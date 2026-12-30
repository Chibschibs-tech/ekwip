import "server-only"
import { splitSupplierReference } from "../../catalogue/text"
import { generateId, pgCode, sql, UNDEFINED_TABLE } from "../../db"
import { HttpError } from "../../http"
import { normalizeReference } from "../suppliers/reference"
import { NEW_STOCK } from "../suppliers/compare"
import { compare, matchOffers, withoutVat, type Field, type StoredOffer, type WatchedProduct } from "./compare"
import type { Offer } from "./page"

const iso = (value: unknown) => (value ? new Date(value as string).toISOString() : null)

/**
 * Quatre tables propres à ce suivi, créées à la première utilisation. Le catalogue n’est modifié que par « decide ».
 * Seules les références déjà vendues par Ekwip sont gardées.
 */
export async function prepareTables() {
  await sql`CREATE TABLE IF NOT EXISTS joutech_runs (
    id VARCHAR(50) PRIMARY KEY, started_at TIMESTAMPTZ NOT NULL DEFAULT now(), finished_at TIMESTAMPTZ,
    lease_until TIMESTAMPTZ, next_page INTEGER NOT NULL DEFAULT 1, last_page INTEGER NOT NULL DEFAULT 1,
    seen INTEGER NOT NULL DEFAULT 0, failed INTEGER NOT NULL DEFAULT 0, problem TEXT, refused BOOLEAN NOT NULL DEFAULT false)`
  await sql`CREATE TABLE IF NOT EXISTS joutech_prices (
    offer_id VARCHAR(30) PRIMARY KEY, reference_key VARCHAR(120) NOT NULL, exact BOOLEAN NOT NULL, name TEXT NOT NULL, url TEXT NOT NULL,
    price NUMERIC(12,2), in_stock BOOLEAN NOT NULL, previous_price NUMERIC(12,2), changed_at TIMESTAMPTZ, stock_changed_at TIMESTAMPTZ,
    pushed_at TIMESTAMPTZ, seen_at TIMESTAMPTZ NOT NULL DEFAULT now())`
  await sql`CREATE TABLE IF NOT EXISTS joutech_decisions (
    id VARCHAR(50) PRIMARY KEY, batch VARCHAR(50) NOT NULL, product_id VARCHAR(50) NOT NULL, field VARCHAR(10) NOT NULL, applied BOOLEAN NOT NULL,
    theirs NUMERIC(12,2) NOT NULL, old_value NUMERIC(12,2) NOT NULL, new_value NUMERIC(12,2) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(), created_by VARCHAR(255), undone_at TIMESTAMPTZ)`
  await sql`CREATE INDEX IF NOT EXISTS idx_joutech_decisions_product ON joutech_decisions(product_id, field, created_at DESC)`
  await sql`CREATE TABLE IF NOT EXISTS joutech_reports (day DATE PRIMARY KEY, sent_at TIMESTAMPTZ NOT NULL DEFAULT now(), problem TEXT)`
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
    // Un refus de Joutech n’est pas retenté tout seul : il faut une demande depuis l’administration.
    if (last?.finished_at && (last.today || last.refused) && !force) return { state: "faite" }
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
export async function finishRun(run: Run, problem: string | null, refused = false) {
  await sql`UPDATE joutech_runs SET finished_at = now(), lease_until = NULL, problem = ${problem}, refused = ${refused}, next_page = ${run.nextPage}, last_page = ${run.lastPage},
    seen = ${run.seen}, failed = ${run.failed} WHERE id = ${run.id}`
}

export async function watchedProducts(): Promise<WatchedProduct[]> {
  const rows = await sql`SELECT p.id, p.name, p.sku, p.price, p.stock_quantity, p.description, c.name AS category, b.name AS brand
    FROM products p LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN brands b ON b.id = p.brand_id
    WHERE p.status = 'active' AND p.product_type = 'sale' AND p.price > 0 ORDER BY p.name, p.id`
  return rows.map(row => ({
    id: row.id, name: row.name, sku: row.sku, price: Number(row.price), stock: Number(row.stock_quantity ?? 0), category: row.category, brand: row.brand,
    reference: splitSupplierReference(row.description).reference ?? null,
  }))
}
export const keysOf = (products: WatchedProduct[]) => new Set(products.flatMap(item => (item.reference ? normalizeReference(item.reference) || [] : [])))

/** « pushed » : envoyé par Joutech à chaque modification, et non lu sur ses pages. */
export async function saveOffers(offers: Offer[], known: Set<string>, pushed = false) {
  // Une même fiche peut revenir sur deux pages si un produit est ajouté pendant la lecture.
  const rows = [...new Map(matchOffers(offers, known).map(offer => [offer.id, offer])).values()]
    .map(({ id, key, exact, name, url, price, inStock }) => ({ offer_id: id, reference_key: key.slice(0, 120), exact, name, url, price, in_stock: inStock }))
  if (!rows.length) return 0
  await sql`
    INSERT INTO joutech_prices AS kept (offer_id, reference_key, exact, name, url, price, in_stock, pushed_at, changed_at, stock_changed_at)
    SELECT offer_id, reference_key, exact, name, url, price, in_stock, CASE WHEN ${pushed} THEN now() END, CASE WHEN ${pushed} THEN now() END, CASE WHEN ${pushed} THEN now() END
    FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS r(offer_id text, reference_key text, exact boolean, name text, url text, price numeric, in_stock boolean)
    ON CONFLICT (offer_id) DO UPDATE SET
      previous_price = CASE WHEN EXCLUDED.price IS DISTINCT FROM kept.price THEN kept.price ELSE kept.previous_price END,
      changed_at = CASE WHEN EXCLUDED.price IS DISTINCT FROM kept.price THEN now() ELSE kept.changed_at END,
      stock_changed_at = CASE WHEN EXCLUDED.in_stock IS DISTINCT FROM kept.in_stock THEN now() ELSE kept.stock_changed_at END,
      reference_key = EXCLUDED.reference_key, exact = EXCLUDED.exact, name = EXCLUDED.name, url = EXCLUDED.url,
      price = EXCLUDED.price, in_stock = EXCLUDED.in_stock, pushed_at = COALESCE(EXCLUDED.pushed_at, kept.pushed_at), seen_at = now()`
  return rows.length
}

/** Une fiche retirée du site de Joutech n’est plus disponible. */
export async function removeOffer(id: string) {
  await sql`UPDATE joutech_prices SET stock_changed_at = CASE WHEN in_stock THEN now() ELSE stock_changed_at END, in_stock = false, pushed_at = now(), seen_at = now() WHERE offer_id = ${id}`
}

/** Joutech envoie-t-il ses modifications ? Alors ses pages n’ont plus besoin d’être lues. */
export async function lastPush(): Promise<string | null> {
  const [row] = await sql`SELECT max(pushed_at) AS at FROM joutech_prices`
  return iso(row?.at)
}

// ---- Comparaison et décisions -----------------------------------------------

/** Dernier état connu de Joutech, comparé à la boutique telle qu’elle est maintenant. */
export async function currentState() {
  const none = { run: null, reading: null, pushedAt: null as string | null, lines: [], missing: [], undo: null }
  let runs
  try {
    runs = await sql`SELECT * FROM joutech_runs ORDER BY started_at DESC LIMIT 30`
  } catch (error) {
    if (pgCode(error) === UNDEFINED_TABLE) return none
    throw error
  }
  const complete = runs.find(row => row.finished_at && !row.problem)
  const reading = runs[0] ? toRun(runs[0]) : null
  const [products, offers, decisions, [batch], pushedAt] = await Promise.all([
    watchedProducts(),
    // Une fiche absente de la dernière lecture complète n’est plus comparée ; une lecture en cours n’efface rien.
    sql`SELECT * FROM joutech_prices WHERE seen_at >= ${complete?.started_at ?? "1970-01-01T00:00:00Z"}`,
    sql`SELECT DISTINCT ON (product_id, field) product_id, field, applied, theirs FROM joutech_decisions WHERE undone_at IS NULL ORDER BY product_id, field, created_at DESC`,
    sql`SELECT batch, field, count(*)::int AS count, max(created_at) AS at FROM joutech_decisions WHERE applied AND undone_at IS NULL GROUP BY batch, field ORDER BY max(created_at) DESC LIMIT 1`,
    lastPush(),
  ])
  if (!complete && !offers.length) return { ...none, reading }
  const kept = (field: Field) => new Map(decisions.filter(row => row.field === field && !row.applied).map(row => [row.product_id as string, Number(row.theirs)]))
  const stored = offers.map((row): StoredOffer => ({
    key: row.reference_key, exact: row.exact, name: row.name, url: row.url, inStock: row.in_stock, changedAt: iso(row.changed_at), stockChangedAt: iso(row.stock_changed_at),
    price: row.price === null ? null : Number(row.price), previous: row.previous_price === null ? null : Number(row.previous_price),
  }))
  const { lines, missing } = compare(products, stored, kept("prix"), kept("stock"))
  return { run: complete ? toRun(complete) : null, reading, pushedAt, lines,
    // Sans lecture complète, un produit absent n’est pas forcément introuvable.
    missing: complete ? missing : [],
    undo: batch ? { batch: String(batch.batch), field: batch.field as Field, count: Number(batch.count), at: iso(batch.at)! } : null }
}
export type State = Awaited<ReturnType<typeof currentState>>

export type Choice = { id: string; ours: number; theirs: number }
/**
 * Applique ou écarte des prix ou des disponibilités. « theirs » est le prix TTC de Joutech, ou 1 en stock et 0 épuisé.
 * Une ligne qui a bougé depuis l’affichage est laissée telle quelle.
 */
export async function decide(field: Field, items: Choice[], apply: boolean, by: string) {
  const { lines } = await currentState()
  const byId = new Map(lines.map(line => [line.id, line]))
  const rows = items.flatMap(({ id, theirs, ours }) => {
    const line = byId.get(id)
    if (!line) return []
    const [now, then, differs] = field === "prix" ? [line.ours, line.theirs, line.kind] : [line.stock, Number(line.inStock), line.stockChange]
    if (then === null || differs === null || then !== theirs || now !== ours) return []
    const old = field === "prix" ? line.price : line.stock
    return [{ id: generateId("choix"), product_id: id, theirs, old_value: old, new_value: !apply ? old : field === "prix" ? withoutVat(theirs) : theirs ? NEW_STOCK : 0 }]
  })
  if (!rows.length) return { done: 0, skipped: items.length }
  const batch = generateId("lot"), list = JSON.stringify(rows)
  // Une seule requête : le produit et le journal changent ensemble, ou pas du tout.
  const done = !apply
    ? await sql`
      INSERT INTO joutech_decisions (id, batch, product_id, field, applied, theirs, old_value, new_value, created_by)
      SELECT id, ${batch}, product_id, ${field}, false, theirs, old_value, new_value, ${by}
      FROM jsonb_to_recordset(${list}::jsonb) AS x(id text, product_id text, theirs numeric, old_value numeric, new_value numeric) RETURNING id`
    : field === "prix"
      ? await sql`
      WITH r AS (SELECT * FROM jsonb_to_recordset(${list}::jsonb) AS x(id text, product_id text, theirs numeric, old_value numeric, new_value numeric)),
      changed AS (UPDATE products p SET price = r.new_value, updated_at = now() FROM r WHERE p.id = r.product_id AND p.price = r.old_value RETURNING p.id)
      INSERT INTO joutech_decisions (id, batch, product_id, field, applied, theirs, old_value, new_value, created_by)
      SELECT r.id, ${batch}, r.product_id, 'prix', true, r.theirs, r.old_value, r.new_value, ${by} FROM r JOIN changed ON changed.id = r.product_id RETURNING id`
      : await sql`
      WITH r AS (SELECT x.id, x.product_id, x.theirs, x.old_value,
          -- Un produit remis en vente retrouve la quantité qu’il avait avant la rupture.
          CASE WHEN x.new_value > 0 THEN COALESCE((SELECT d.old_value FROM joutech_decisions d WHERE d.product_id = x.product_id AND d.field = 'stock' AND d.applied
            AND d.undone_at IS NULL AND d.new_value = 0 AND d.old_value > 0 ORDER BY d.created_at DESC LIMIT 1), x.new_value) ELSE 0 END AS new_value
        FROM jsonb_to_recordset(${list}::jsonb) AS x(id text, product_id text, theirs numeric, old_value numeric, new_value numeric)),
      changed AS (UPDATE products p SET stock_quantity = r.new_value::int, updated_at = now() FROM r WHERE p.id = r.product_id AND COALESCE(p.stock_quantity, 0) = r.old_value RETURNING p.id)
      INSERT INTO joutech_decisions (id, batch, product_id, field, applied, theirs, old_value, new_value, created_by)
      SELECT r.id, ${batch}, r.product_id, 'stock', true, r.theirs, r.old_value, r.new_value, ${by} FROM r JOIN changed ON changed.id = r.product_id RETURNING id`
  return { done: done.length, skipped: items.length - done.length }
}

/** Remet les valeurs d’avant la dernière mise à jour. Un produit modifié depuis à la main est laissé tel quel. */
export async function undo(batch: string) {
  const [last] = await sql`SELECT batch, field FROM joutech_decisions WHERE applied AND undone_at IS NULL ORDER BY created_at DESC LIMIT 1`
  if (last?.batch !== batch) throw new HttpError(409, "Cette mise à jour n’est plus la dernière. Rechargez la page.")
  const restored = last.field === "prix"
    ? await sql`
    WITH undone AS (UPDATE joutech_decisions SET undone_at = now() WHERE batch = ${batch} AND undone_at IS NULL RETURNING product_id, old_value, new_value)
    UPDATE products p SET price = undone.old_value, updated_at = now() FROM undone WHERE p.id = undone.product_id AND p.price = undone.new_value RETURNING p.id`
    : await sql`
    WITH undone AS (UPDATE joutech_decisions SET undone_at = now() WHERE batch = ${batch} AND undone_at IS NULL RETURNING product_id, old_value, new_value)
    UPDATE products p SET stock_quantity = undone.old_value::int, updated_at = now() FROM undone WHERE p.id = undone.product_id AND COALESCE(p.stock_quantity, 0) = undone.new_value RETURNING p.id`
  return { done: restored.length }
}

// ---- Rapport ----------------------------------------------------------------

/** Un rapport par jour au plus. Donne la date du rapport précédent, pour ne citer que ce qui a bougé depuis. */
export async function claimReport(problem: string | null) {
  const [before] = await sql`SELECT sent_at, problem, (SELECT max(sent_at) FROM joutech_reports WHERE problem IS NULL) AS good
    FROM joutech_reports WHERE day < (now() AT TIME ZONE 'Africa/Casablanca')::date ORDER BY day DESC LIMIT 1`
  const mine = await sql`INSERT INTO joutech_reports (day, problem) VALUES ((now() AT TIME ZONE 'Africa/Casablanca')::date, ${problem}) ON CONFLICT (day) DO NOTHING RETURNING day`
  if (!mine.length) return null
  const since = iso(before?.good)
  return { first: since === null, since: since ?? "1970-01-01T00:00:00.000Z",
    // Une panne qui dure n’est signalée que le premier jour.
    known: problem !== null && before?.problem === problem }
}
