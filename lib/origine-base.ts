import "server-only"
import { pgCode, sql, UNDEFINED_TABLE } from "./db"
import { channelOf, type Origin } from "./origine"

const TABLES = [
  () => sql`CREATE TABLE IF NOT EXISTS lead_sources (ref_id VARCHAR(60) PRIMARY KEY, channel VARCHAR(60) NOT NULL, details JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  () => sql`CREATE TABLE IF NOT EXISTS contact_clicks (day DATE NOT NULL DEFAULT CURRENT_DATE, kind VARCHAR(12) NOT NULL, channel VARCHAR(60) NOT NULL,
    campaign VARCHAR(100) NOT NULL DEFAULT '', clicks INT NOT NULL DEFAULT 1, PRIMARY KEY (day, kind, channel, campaign))`,
]
async function withTables<T>(run: () => Promise<T>): Promise<T> {
  try { return await run() } catch (error) {
    if (pgCode(error) !== UNDEFINED_TABLE) throw error
    for (const create of TABLES) await create()
    return run()
  }
}

/** Origine d’une demande ou d’une commande. Un échec est noté, jamais montré au client : la demande est déjà enregistrée. */
export async function saveOrigin(id: string, o: Origin | undefined) {
  if (!o) return
  try {
    await withTables(() => sql`INSERT INTO lead_sources (ref_id, channel, details) VALUES (${id}, ${channelOf(o)}, ${JSON.stringify(o)}::jsonb) ON CONFLICT DO NOTHING`)
  } catch (error) { console.warn("Ekwip: origine non enregistrée", id, pgCode(error)) }
}
export async function forgetOrigin(id: string) {
  try { await sql`DELETE FROM lead_sources WHERE ref_id = ${id}` } catch (error) { if (pgCode(error) !== UNDEFINED_TABLE) throw error }
}
export async function originsOf(ids: string[]): Promise<Map<string, Origin>> {
  try {
    const rows = ids.length ? await sql<{ ref_id: string; details: Origin }>`SELECT ref_id, details FROM lead_sources WHERE ref_id = ANY(${ids})` : []
    return new Map(rows.map(row => [row.ref_id, row.details]))
  } catch (error) {
    if (pgCode(error) !== UNDEFINED_TABLE) throw error
    return new Map()
  }
}

export const CLICK_KINDS = ["whatsapp", "telephone"] as const
export type ClickKind = (typeof CLICK_KINDS)[number]
/** Compte un clic par jour, canal et campagne. Rien n’est gardé sur le visiteur. */
export const countClick = (kind: ClickKind, o: Origin | undefined) => withTables(() => sql`
  INSERT INTO contact_clicks (kind, channel, campaign) VALUES (${kind}, ${channelOf(o)}, ${o?.campaign ?? ""})
  ON CONFLICT (day, kind, channel, campaign) DO UPDATE SET clicks = contact_clicks.clicks + 1`)

export type OriginLine = { channel: string; campaign: string; requests: number; won: number; orders: number; amount: number; whatsapp: number; telephone: number }
/** D’où viennent les demandes, les commandes et les appels des 90 derniers jours. */
export async function originReport(): Promise<OriginLine[]> {
  const lines = new Map<string, OriginLine>()
  const line = (channel: string, campaign: string) => {
    const key = channel + "\n" + campaign
    return lines.get(key) ?? lines.set(key, { channel, campaign, requests: 0, won: 0, orders: 0, amount: 0, whatsapp: 0, telephone: 0 }).get(key)!
  }
  const add = (rows: { id: string; status: string; subtotal?: unknown }[], origins: Map<string, Origin>, order: boolean) => {
    for (const row of rows) {
      const found = origins.get(row.id), target = line(channelOf(found), found?.campaign ?? "")
      if (order) { target.orders++; target.amount += Number(row.subtotal ?? 0) }
      else { target.requests++; if (row.status === "accepted") target.won++ }
    }
  }
  const [requests, orders] = await Promise.all([
    sql<{ id: string; status: string }>`SELECT id, status FROM quote_requests WHERE created_at >= now() - interval '90 days'`,
    sql<{ id: string; status: string; subtotal: string }>`SELECT id, status, subtotal FROM orders WHERE status <> 'cancelled' AND created_at >= now() - interval '90 days'`,
  ])
  const origins = await originsOf([...requests, ...orders].map(row => row.id))
  add(requests, origins, false)
  add(orders, origins, true)
  try {
    const clicks = await sql<{ kind: ClickKind; channel: string; campaign: string; clicks: number }>`
      SELECT kind, channel, campaign, sum(clicks)::int AS clicks FROM contact_clicks WHERE day >= CURRENT_DATE - 90 GROUP BY kind, channel, campaign`
    for (const row of clicks) line(row.channel, row.campaign)[row.kind] += row.clicks
  } catch (error) { if (pgCode(error) !== UNDEFINED_TABLE) throw error }
  const weight = (item: OriginLine) => item.requests * 3 + item.orders * 3 + item.whatsapp + item.telephone
  return [...lines.values()].sort((a, b) => weight(b) - weight(a) || a.channel.localeCompare(b.channel, "fr"))
}
