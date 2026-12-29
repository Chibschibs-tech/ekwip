import "server-only"
import { splitSupplierReference } from "../../catalogue/text"
import { generateId, pgCode, sql, UNDEFINED_TABLE } from "../../db"
import { HttpError } from "../../http"
import { normalizeReference } from "../suppliers/reference"
import { compare, matchOffers, withoutVat, type StoredOffer, type WatchedProduct } from "./compare"
import type { Offer } from "./page"

const iso = (value: unknown) => (value ? new Date(value as string).toISOString() : null)

/**
 * Trois tables propres à ce suivi, créées à la première lecture. Le catalogue n’est modifié que par « decide ».
 * Seules les références déjà vendues par Ekwip sont gardées.
 */
export async function prepareTables() {
  await sql`CREATE TABLE IF NOT EXISTS joutech_runs (
    id VARCHAR(50) PRIMARY KEY, started_at TIMESTAMPTZ NOT NULL DEFAULT now(), finished_at TIMESTAMPTZ, reported_at TIMESTAMPTZ,
    lease_until TIMESTAMPTZ, next_page INTEGER NOT NULL DEFAULT 1, last_page INTEGER NOT NULL DEFAULT 1,
    seen INTEGER NOT NULL DEFAULT 0, failed INTEGER NOT NULL DEFAULT 0, problem TEXT)`
  await sql`CREATE TABLE IF NOT EXISTS joutech_prices (
    offer_id VARCHAR(30) PRIMARY KEY, reference_key VARCHAR(120) NOT NULL, exact BOOLEAN NOT NULL, name TEXT NOT NULL, url TEXT NOT NULL,
    price NUMERIC(12,2), in_stock BOOLEAN NOT NULL, previous_price NUMERIC(12,2), changed_at TIMESTAMPTZ, stock_changed_at TIMESTAMPTZ,
    run_id VARCHAR(50) NOT NULL, seen_at TIMESTAMPTZ NOT NULL DEFAULT now())`
  await sql`CREATE TABLE IF NOT EXISTS joutech_decisions (
    id VARCHAR(50) PRIMARY KEY, batch VARCHAR(50) NOT NULL, product_id VARCHAR(50) NOT NULL, applied BOOLEAN NOT NULL,
    their_price NUMERIC(12,2) NOT NULL, old_price NUMERIC(12,2) NOT NULL, new_price NUMERIC(12,2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(), created_by VARCHAR(255), undone_at TIMESTAMPTZ)`
  await sql`CREATE INDEX IF NOT EXISTS idx_joutech_decisions_product ON joutech_decisions(product_id, created_at DESC)`
}

// ---- Lecture en cours -------------------------------------------------------

export type Run = { id: string; startedAt: string; finishedAt: string | null; nextPage: number; lastPage: number; seen: number; failed: number; problem: string | null }
const toRun = (row: Record<string, unknown>): Run => ({
  id: String(row.id), startedAt: iso(row.started_at)!, finishedAt: iso(row.finished_at), nextPage: Number(row.next_page), lastPage: Number(row.last_page),
  seen: Number(row.seen), failed: Number(row.failed), problem: (row.problem as string | null) ?? null,
})

/**
 * Reprend la lecture commencée, ou en ouvre une. Une seule à la fois : la réservation expire seule si le serveur s’arrête.
 * Sans demande explicite, une lecture par jour au plus, quel que soit le nombre d’appels.
 */
export async function openRun(force: boolean, seconds: number): Promise<{ run: Run } | { state: "faite" | "occupée" }> {
  const [last] = await sql`SELECT *, started_at > now() - interval '12 hours' AS recent, (started_at AT TIME ZONE 'Africa/Casablanca')::date = (now() AT TIME ZONE 'Africa/Casablanca')::date AS today,
    lease_until > now() AS leased FROM joutech_runs ORDER BY started_at DESC LIMIT 1`
  if (last?.leased) return { state: "occupée" }
  let id = last?.id as string | undefined
  if (!last || last.finished_at || !last.recent) {
    if (last?.finished_at && last.today && !force) return { state: "faite" }
    id = generateId("lecture")
    // Deux appels simultanés : un seul ouvre la lecture.
    const opened = await sql`INSERT INTO joutech_runs (id) SELECT ${id} WHERE NOT EXISTS (SELECT 1 FROM joutech_runs WHERE started_at > now() - interval '5 seconds') RETURNING id`
    if (!opened.length) return { state: "occupée" }
  }
  const [run] = await sql`UPDATE joutech_runs SET lease_until = now() + make_interval(secs => ${seconds}) WHERE id = ${id!} AND (lease_until IS NULL OR lease_until < now()) RETURNING *`
  return run ? { run: toRun(run) } : { state: "occupée" }
}

export async function saveProgress(run: Run, seconds: number) {
  await sql`UPDATE joutech_runs SET next_page = ${run.nextPage}, last_page = ${run.lastPage}, seen = ${run.seen}, failed = ${run.failed},
    lease_until = now() + make_interval(secs => ${seconds}) WHERE id = ${run.id}`
}
export async function releaseRun(run: Run) {
  await sql`UPDATE joutech_runs SET lease_until = NULL WHERE id = ${run.id}`
}
export async function finishRun(run: Run, problem: string | null) {
  await sql`UPDATE joutech_runs SET finished_at = now(), lease_until = NULL, problem = ${problem}, next_page = ${run.nextPage}, last_page = ${run.lastPage},
    seen = ${run.seen}, failed = ${run.failed} WHERE id = ${run.id}`
}

export async function watchedProducts(): Promise<WatchedProduct[]> {
  const rows = await sql`SELECT p.id, p.name, p.sku, p.price, p.description, c.name AS category, b.name AS brand
    FROM products p LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN brands b ON b.id = p.brand_id
    WHERE p.status = 'active' AND p.product_type = 'sale' AND p.price > 0 ORDER BY p.name, p.id`
  return rows.map(row => ({
    id: row.id, name: row.name, sku: row.sku, price: Number(row.price), category: row.category, brand: row.brand,
    reference: splitSupplierReference(row.description).reference ?? null,
  }))
}
export const keysOf = (products: WatchedProduct[]) => new Set(products.flatMap(item => (item.reference ? normalizeReference(item.reference) || [] : [])))

export async function saveOffers(run: Run, offers: Offer[], known: Set<string>) {
  // Une même fiche peut revenir sur deux pages si un produit est ajouté pendant la lecture.
  const rows = [...new Map(matchOffers(offers, known).map(offer => [offer.id, offer])).values()]
    .map(({ id, key, exact, name, url, price, inStock }) => ({ offer_id: id, reference_key: key.slice(0, 120), exact, name, url, price, in_stock: inStock }))
  if (!rows.length) return
  await sql`
    INSERT INTO joutech_prices AS kept (offer_id, reference_key, exact, name, url, price, in_stock, run_id)
    SELECT offer_id, reference_key, exact, name, url, price, in_stock, ${run.id}
    FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS r(offer_id text, reference_key text, exact boolean, name text, url text, price numeric, in_stock boolean)
    ON CONFLICT (offer_id) DO UPDATE SET
      previous_price = CASE WHEN EXCLUDED.price IS DISTINCT FROM kept.price THEN kept.price ELSE kept.previous_price END,
      changed_at = CASE WHEN EXCLUDED.price IS DISTINCT FROM kept.price THEN now() ELSE kept.changed_at END,
      stock_changed_at = CASE WHEN EXCLUDED.in_stock IS DISTINCT FROM kept.in_stock THEN now() ELSE kept.stock_changed_at END,
      reference_key = EXCLUDED.reference_key, exact = EXCLUDED.exact, name = EXCLUDED.name, url = EXCLUDED.url,
      price = EXCLUDED.price, in_stock = EXCLUDED.in_stock, run_id = EXCLUDED.run_id, seen_at = now()`
}

// ---- Comparaison et décisions -----------------------------------------------

/** Dernière lecture complète, comparée à la boutique telle qu’elle est maintenant. */
export async function currentState() {
  const none = { run: null, reading: null, lines: [], missing: [], undo: null }
  let runs
  try {
    runs = await sql`SELECT * FROM joutech_runs ORDER BY started_at DESC LIMIT 30`
  } catch (error) {
    if (pgCode(error) === UNDEFINED_TABLE) return none
    throw error
  }
  const complete = runs.find(row => row.finished_at && !row.problem)
  const latest = runs[0] ? toRun(runs[0]) : null
  if (!complete) return { ...none, reading: latest }
  const [products, offers, decisions, [batch]] = await Promise.all([
    watchedProducts(),
    // Une fiche retirée par Joutech n’est plus comparée ; une lecture en cours n’efface rien.
    sql`SELECT * FROM joutech_prices WHERE seen_at >= ${complete.started_at}`,
    sql`SELECT DISTINCT ON (product_id) product_id, applied, their_price FROM joutech_decisions WHERE undone_at IS NULL ORDER BY product_id, created_at DESC`,
    sql`SELECT batch, count(*)::int AS count, max(created_at) AS at FROM joutech_decisions WHERE applied AND undone_at IS NULL GROUP BY batch ORDER BY max(created_at) DESC LIMIT 1`,
  ])
  const kept = new Map(decisions.filter(row => !row.applied).map(row => [row.product_id as string, Number(row.their_price)]))
  const stored = offers.map((row): StoredOffer => ({
    key: row.reference_key, exact: row.exact, name: row.name, url: row.url, inStock: row.in_stock, changedAt: iso(row.changed_at),
    price: row.price === null ? null : Number(row.price), previous: row.previous_price === null ? null : Number(row.previous_price),
  }))
  return { run: toRun(complete), reading: latest, ...compare(products, stored, kept),
    undo: batch ? { batch: String(batch.batch), count: Number(batch.count), at: iso(batch.at)! } : null }
}
export type State = Awaited<ReturnType<typeof currentState>>

/** Applique ou écarte des prix. Une ligne dont le prix a bougé depuis l’affichage est laissée telle quelle. */
export async function decide(items: { id: string; theirs: number; ours: number }[], apply: boolean, by: string) {
  const { lines } = await currentState()
  const byId = new Map(lines.map(line => [line.id, line]))
  const rows = items.flatMap(({ id, theirs, ours }) => {
    const line = byId.get(id)
    if (!line || line.theirs === null || line.kind === null || line.theirs !== theirs || line.ours !== ours) return []
    return [{ id: generateId("prix"), product_id: id, their_price: theirs, old_price: line.price, new_price: apply ? withoutVat(theirs) : line.price }]
  })
  if (!rows.length) return { done: 0, skipped: items.length }
  const batch = generateId("lot"), list = JSON.stringify(rows)
  // Une seule requête : le prix et le journal changent ensemble, ou pas du tout.
  const done = apply
    ? await sql`
      WITH r AS (SELECT * FROM jsonb_to_recordset(${list}::jsonb) AS x(id text, product_id text, their_price numeric, old_price numeric, new_price numeric)),
      changed AS (UPDATE products p SET price = r.new_price, updated_at = now() FROM r WHERE p.id = r.product_id AND p.price = r.old_price RETURNING p.id)
      INSERT INTO joutech_decisions (id, batch, product_id, applied, their_price, old_price, new_price, created_by)
      SELECT r.id, ${batch}, r.product_id, true, r.their_price, r.old_price, r.new_price, ${by} FROM r JOIN changed ON changed.id = r.product_id RETURNING id`
    : await sql`
      INSERT INTO joutech_decisions (id, batch, product_id, applied, their_price, old_price, new_price, created_by)
      SELECT id, ${batch}, product_id, false, their_price, old_price, new_price, ${by}
      FROM jsonb_to_recordset(${list}::jsonb) AS x(id text, product_id text, their_price numeric, old_price numeric, new_price numeric) RETURNING id`
  return { done: done.length, skipped: items.length - done.length }
}

/** Remet les prix d’avant la dernière mise à jour. Un prix modifié depuis à la main est laissé tel quel. */
export async function undo(batch: string) {
  const [last] = await sql`SELECT batch FROM joutech_decisions WHERE applied AND undone_at IS NULL ORDER BY created_at DESC LIMIT 1`
  if (last?.batch !== batch) throw new HttpError(409, "Cette mise à jour n’est plus la dernière. Rechargez la page.")
  const restored = await sql`
    WITH undone AS (UPDATE joutech_decisions SET undone_at = now() WHERE batch = ${batch} AND undone_at IS NULL RETURNING product_id, old_price, new_price)
    UPDATE products p SET price = undone.old_price, updated_at = now() FROM undone WHERE p.id = undone.product_id AND p.price = undone.new_price RETURNING p.id`
  return { done: restored.length }
}

// ---- Rapport ----------------------------------------------------------------

/** Ce qui a bougé depuis le dernier rapport. Une lecture n’est rapportée qu’une fois. */
export async function claimReport(run: Run) {
  const [before] = await sql`SELECT max(reported_at) AS at, count(*) FILTER (WHERE finished_at IS NOT NULL AND problem IS NULL)::int AS complete FROM joutech_runs WHERE id <> ${run.id}`
  const mine = await sql`UPDATE joutech_runs SET reported_at = now() WHERE id = ${run.id} AND reported_at IS NULL RETURNING id`
  if (!mine.length) return null
  const since = iso(before.at) ?? "1970-01-01T00:00:00.000Z"
  const stock = await sql`SELECT reference_key FROM joutech_prices WHERE NOT in_stock AND stock_changed_at >= ${since}`
  return { first: Number(before.complete) === 0, since, outOfStock: new Set(stock.map(row => row.reference_key as string)) }
}
