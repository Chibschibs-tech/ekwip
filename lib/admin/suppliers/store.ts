import "server-only"
import type { z } from "zod"
import { searchable, splitSupplierReference } from "../../catalogue/text"
import { generateId, pgCode, sql, UNIQUE_VIOLATION, type Row } from "../../db"
import { HttpError } from "../../http"
import { compare, type Decision, type Item, type ListedOffer, type ShopProduct } from "./compare"
import { SUPPLIER_IDS, type Kind, type PriceRule, type Rounding, type SupplierId } from "./model"
import type { ColumnMaps } from "./parse"
import { sellingPrice } from "./pricing"
import { normalizeReference } from "./reference"
import type * as schemas from "./schemas"

type Input<S extends z.ZodType> = z.output<S>
const number = (value: unknown) => (value === null || value === undefined ? null : Number(value))
const iso = (value: unknown) => (value ? new Date(value as string).toISOString() : null)

// ---- Réglages ---------------------------------------------------------------

export async function readSettings() {
  const [row] = await sql`SELECT * FROM supplier_settings WHERE id = 'default'`
  return {
    coefficient: number(row?.coefficient), initial: number(row?.initial_coefficient),
    categories: (row?.category_coefficients ?? {}) as Record<string, number>, rounding: (row?.rounding ?? "none") as Rounding,
    threshold: Number(row?.threshold ?? 20), columnMaps: (row?.column_maps ?? {}) as ColumnMaps, updatedAt: iso(row?.updated_at), updatedBy: (row?.updated_by ?? null) as string | null,
  }
}
export type SupplierSettings = Awaited<ReturnType<typeof readSettings>>

export async function saveSettings(input: Input<typeof schemas.settings>, email: string) {
  const categories = JSON.stringify(input.categories)
  await sql`
    INSERT INTO supplier_settings (id, coefficient, category_coefficients, rounding, threshold, updated_by)
    VALUES ('default', ${input.coefficient}::numeric, ${categories}::jsonb, ${input.rounding}, ${input.threshold}, ${email})
    ON CONFLICT (id) DO UPDATE SET coefficient = EXCLUDED.coefficient, category_coefficients = EXCLUDED.category_coefficients,
      rounding = EXCLUDED.rounding, threshold = EXCLUDED.threshold, updated_at = now(), updated_by = EXCLUDED.updated_by`
  await refreshDraft()
  return readSettings()
}

/** Retient les colonnes choisies à la main : le même format sera reconnu le mois suivant. */
export async function saveColumnMap({ signature, columns }: Input<typeof schemas.columnMap>) {
  await sql`INSERT INTO supplier_settings (id, column_maps) VALUES ('default', jsonb_build_object(${signature}::text, ${JSON.stringify(columns)}::jsonb))
    ON CONFLICT (id) DO UPDATE SET column_maps = supplier_settings.column_maps || EXCLUDED.column_maps`
}

// ---- Listes de prix ---------------------------------------------------------

const list = (row: Row) => ({
  id: row.id as string, supplier: row.supplier as SupplierId, series: row.series as string, fileName: row.file_name as string,
  date: row.day as string, count: Number(row.stats?.count ?? 0), createdAt: iso(row.created_at)!,
})
export type SupplierList = ReturnType<typeof list> & { carried: boolean }

export async function createList(input: Input<typeof schemas.newList>, email: string) {
  const id = generateId("list")
  await sql`INSERT INTO supplier_lists (id, supplier, series, file_name, file_hash, list_date, stats, created_by)
    VALUES (${id}, ${input.supplier}, ${input.series}, ${input.fileName}, ${input.fileHash}, ${input.date}::date, ${JSON.stringify(input.stats)}::jsonb, ${email})`
  await addOffers(id, { from: 0, total: input.total, offers: input.offers })
  return { id }
}

/** Un envoi répété ne crée pas de doublon. La liste devient utilisable quand toutes ses lignes sont arrivées. */
export async function addOffers(id: string, { from, total, offers }: Input<typeof schemas.moreOffers>) {
  // La clé de comparaison est toujours calculée ici, jamais reçue du navigateur.
  const rows = offers.map((offer, index) => ({ ...offer, position: from + index, key: normalizeReference(offer.reference).slice(0, 100) }))
  const [found] = await sql`SELECT ready FROM supplier_lists WHERE id = ${id}`
  if (!found) throw new HttpError(404, "Liste introuvable.")
  if (found.ready) return
  await sql`
    INSERT INTO supplier_offers (list_id, position, sheet, row_number, reference, reference_key, designation, brand, family, section, price, list_price, availability, available, issue)
    SELECT ${id}::varchar, o.position, o.sheet, o."row", o.reference, o.key, o.designation, o.brand, o.family, o.section, o.price, o."listPrice", o.availability, o.available, o.issue
    FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS o(position int, sheet varchar, "row" int, reference varchar, key varchar, designation text, brand varchar,
      family varchar, section varchar, price numeric, "listPrice" numeric, availability varchar, available boolean, issue varchar)
    ON CONFLICT DO NOTHING`
  await sql`UPDATE supplier_lists l SET ready = true, stats = l.stats || jsonb_build_object('count', n.count)
    FROM (SELECT count(*)::int AS count FROM supplier_offers WHERE list_id = ${id}) n WHERE l.id = ${id} AND n.count >= ${total}`
}

// ---- Mises à jour -----------------------------------------------------------

type ListUse = { id: string; carried: boolean }
const run = (row: Row) => ({
  id: row.id as string, status: row.status as "draft" | "applied" | "undone", summary: (row.summary ?? null) as Record<string, number> | null,
  rule: { coefficient: number(row.settings?.coefficient), threshold: Number(row.settings?.threshold ?? 20) },
  createdAt: iso(row.created_at)!, createdBy: row.created_by as string | null, comparedAt: iso(row.compared_at),
  appliedAt: iso(row.applied_at), appliedBy: row.applied_by as string | null, undoneAt: iso(row.undone_at), undoneBy: row.undone_by as string | null,
})

/** Listes utilisées par des mises à jour, dans l’ordre fournisseur prioritaire puis contenu. */
async function withLists<T extends Row>(rows: T[]) {
  const ids = [...new Set(rows.flatMap(row => (row.list_ids as ListUse[]).map(use => use.id)))]
  const lists = new Map((ids.length ? await sql`SELECT *, to_char(list_date, 'YYYY-MM-DD') AS day FROM supplier_lists WHERE id = ANY(${ids})` : []).map(row => [row.id as string, list(row)]))
  return rows.map(row => ({ ...run(row), lists: (row.list_ids as ListUse[]).flatMap(use => { const found = lists.get(use.id); return found ? [{ ...found, carried: use.carried }] : [] }) }))
}
export type SupplierRun = Awaited<ReturnType<typeof withLists>>[number]

export async function overview() {
  const [settings, rows] = await Promise.all([
    readSettings(),
    sql`SELECT * FROM supplier_runs ORDER BY status = 'draft' DESC, COALESCE(applied_at, created_at) DESC LIMIT 40`,
  ])
  const runs = await withLists(rows)
  const { columnMaps, ...rule } = settings
  return { rule, columnMaps, draft: runs.find(item => item.status === "draft") ?? null, history: runs.filter(item => item.status !== "draft"), latest: runs.find(item => item.status === "applied")?.id ?? null }
}
export type SupplierOverview = Awaited<ReturnType<typeof overview>>

export async function startRun(ids: string[], email: string) {
  const { coefficient } = await readSettings()
  if (!coefficient) throw new HttpError(409, "Indiquez d’abord le coefficient de vente dans les réglages.")
  const added = await sql`SELECT id, supplier, series, ready FROM supplier_lists WHERE id = ANY(${ids})`
  if (added.length !== new Set(ids).size || added.some(item => !item.ready)) throw new HttpError(409, "Une liste n’a pas été reçue en entier. Ajoutez-la de nouveau.")
  // Une liste reçue remplace la précédente du même contenu ; les autres restent valables jusqu’à leur propre remplacement.
  const [last] = await sql`SELECT list_ids FROM supplier_runs WHERE status = 'applied' ORDER BY applied_at DESC LIMIT 1`
  const previous = ((last?.list_ids ?? []) as ListUse[]).map(use => use.id)
  const kept = (previous.length ? await sql`SELECT id, supplier, series FROM supplier_lists WHERE id = ANY(${previous})` : [])
    .filter(old => !added.some(item => item.id === old.id || (item.supplier === old.supplier && item.series === old.series)))
  const uses: ListUse[] = [...added.map(item => ({ id: item.id as string, carried: false })), ...kept.map(item => ({ id: item.id as string, carried: true }))]

  const id = generateId("maj")
  await sql`DELETE FROM supplier_runs WHERE status = 'draft'`
  try { await sql`INSERT INTO supplier_runs (id, list_ids, created_by) VALUES (${id}, ${JSON.stringify(uses)}::jsonb, ${email})` } catch (error) {
    if (pgCode(error) === UNIQUE_VIOLATION) throw new HttpError(409, "Une autre comparaison vient de commencer. Actualisez la page.")
    throw error
  }
  try { await refreshRun(id) } catch (error) {
    await sql`DELETE FROM supplier_runs WHERE id = ${id} AND compared_at IS NULL`
    throw error
  }
  // Listes envoyées puis abandonnées.
  await sql`DELETE FROM supplier_lists l WHERE created_at < now() - interval '1 day'
    AND NOT EXISTS (SELECT 1 FROM supplier_runs r WHERE r.list_ids @> jsonb_build_array(jsonb_build_object('id', l.id)))`
  return { id }
}

export async function dropDraft(id: string) {
  const [row] = await sql`DELETE FROM supplier_runs WHERE id = ${id} AND status = 'draft' RETURNING id`
  if (!row) throw new HttpError(409, "Cette mise à jour n’est plus en préparation.")
}

async function refreshDraft() {
  const [draft] = await sql`SELECT id FROM supplier_runs WHERE status = 'draft'`
  if (draft) await refreshRun(draft.id)
}

/** Refait la comparaison avec le catalogue et les réglages du moment. Les réponses déjà données sont gardées. */
export async function refreshRun(id: string) {
  const [draft] = await sql`SELECT list_ids FROM supplier_runs WHERE id = ${id} AND status = 'draft'`
  if (!draft) throw new HttpError(409, "Cette mise à jour n’est plus en préparation.")
  const listIds = (draft.list_ids as ListUse[]).map(use => use.id)
  const [settings, products, offers, links, previous, categories, brands] = await Promise.all([
    readSettings(),
    sql`SELECT p.id, p.sku, p.name, p.description, p.status, p.category_id, p.brand_id, p.price, p.cost_price, p.stock_quantity,
        l.product_id IS NOT NULL AS locked, last.new_price AS applied_price, stock.old_stock AS stock_before
      FROM products p LEFT JOIN supplier_locks l ON l.product_id = p.id
      LEFT JOIN LATERAL (SELECT i.new_price FROM supplier_run_items i JOIN supplier_runs r ON r.id = i.run_id
        WHERE i.product_id = p.id AND i.applied AND r.status = 'applied' ORDER BY r.applied_at DESC LIMIT 1) last ON true
      LEFT JOIN LATERAL (SELECT i.old_stock, i.new_stock FROM supplier_run_items i JOIN supplier_runs r ON r.id = i.run_id
        WHERE i.product_id = p.id AND i.applied AND r.status = 'applied' AND i.old_stock <> i.new_stock ORDER BY r.applied_at DESC LIMIT 1) stock ON stock.new_stock = 0
      WHERE p.product_type = 'sale'`,
    sql`SELECT o.*, l.supplier, to_char(l.list_date, 'YYYY-MM-DD') AS day FROM supplier_offers o JOIN supplier_lists l ON l.id = o.list_id
      WHERE o.list_id = ANY(${listIds}) ORDER BY o.list_id, o.position`,
    sql`SELECT supplier, reference_key, product_id, same FROM supplier_links`,
    sql`SELECT key, decisions FROM supplier_run_items WHERE run_id = ${id} AND decisions <> '{}'::jsonb`,
    sql`SELECT id, name, slug FROM categories WHERE is_active = true`,
    sql`SELECT id, name, slug FROM brands`,
  ])
  if (!settings.coefficient) throw new HttpError(409, "Indiquez d’abord le coefficient de vente dans les réglages.")
  const rule: PriceRule = { coefficient: settings.coefficient, categories: settings.categories, rounding: settings.rounding, threshold: settings.threshold }
  const start: PriceRule | null = settings.initial ? { coefficient: settings.initial, categories: {}, rounding: "none", threshold: 100 } : null

  const items = compare({
    rule, categories: categories as any[], brands: brands as any[],
    products: products.map((p): ShopProduct => {
      const { text, reference } = splitSupplierReference(p.description), cost = number(p.cost_price)
      return {
        id: p.id, sku: p.sku, name: p.name, text: text.startsWith(p.name) ? text : p.name + " " + text, status: p.status, categoryId: p.category_id, brandId: p.brand_id,
        // Un produit ajouté à la main peut porter la référence constructeur dans son SKU.
        reference: reference ?? (/^EK-BTQ-/.test(p.sku) ? null : p.sku), price: Number(p.price), cost, stock: Number(p.stock_quantity ?? 0), locked: p.locked,
        expectedPrice: number(p.applied_price) ?? (cost && start ? sellingPrice(cost, null, start) : null), stockBefore: number(p.stock_before),
      }
    }),
    offers: offers.map((o): ListedOffer => ({
      ref: o.list_id + ":" + o.position, supplier: o.supplier, key: o.reference_key, date: o.day, sheet: o.sheet, row: o.row_number, reference: o.reference, designation: o.designation,
      brand: o.brand, family: o.family, section: o.section, price: number(o.price), listPrice: number(o.list_price), availability: o.availability, available: o.available, issue: o.issue,
    })),
    links: links.map(link => ({ supplier: link.supplier, key: link.reference_key, productId: link.product_id, same: link.same })),
    decisions: new Map(previous.map(row => [row.key as string, row.decisions as Decision])),
  })
  await saveItems(id, items, rule)
}

/** Remplace les lignes de la comparaison en une seule instruction. */
async function saveItems(id: string, items: Item[], rule: PriceRule) {
  await sql`
    WITH input AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(items)}::jsonb) AS i(key varchar, kind varchar, "productId" varchar, sku varchar, name varchar, slug varchar, "referenceKey" varchar,
        supplier varchar, offers jsonb, offer varchar, cheaper numeric, change numeric, "oldCost" numeric, "newCost" numeric, "oldPrice" numeric, "newPrice" numeric,
        "oldStock" int, "newStock" int, "categoryId" varchar, "brandId" varchar, reasons jsonb, search text, rank int, selectable boolean, selected boolean, decisions jsonb)
    ), run AS (
      UPDATE supplier_runs SET compared_at = now(), settings = ${JSON.stringify(rule)}::jsonb WHERE id = ${id} AND status = 'draft' RETURNING id
    ), gone AS (
      DELETE FROM supplier_run_items i USING run WHERE i.run_id = run.id AND NOT EXISTS (SELECT 1 FROM input WHERE input.key = i.key)
    )
    INSERT INTO supplier_run_items (run_id, key, kind, product_id, sku, name, slug, reference_key, supplier, offers, offer, cheaper, change, old_cost, new_cost, old_price, new_price,
      old_stock, new_stock, category_id, brand_id, reasons, search, rank, selectable, selected, decisions)
    SELECT run.id, i.key, i.kind, i."productId", i.sku, i.name, i.slug, i."referenceKey", i.supplier, i.offers, i.offer, i.cheaper, i.change, i."oldCost", i."newCost", i."oldPrice", i."newPrice",
      i."oldStock", i."newStock", i."categoryId", i."brandId", i.reasons, i.search, i.rank, i.selectable, i.selected, i.decisions
    FROM input i, run
    ON CONFLICT (run_id, key) DO UPDATE SET kind = EXCLUDED.kind, product_id = EXCLUDED.product_id, sku = EXCLUDED.sku, name = EXCLUDED.name, slug = EXCLUDED.slug, reference_key = EXCLUDED.reference_key,
      supplier = EXCLUDED.supplier, offers = EXCLUDED.offers, offer = EXCLUDED.offer, cheaper = EXCLUDED.cheaper, change = EXCLUDED.change, old_cost = EXCLUDED.old_cost, new_cost = EXCLUDED.new_cost,
      old_price = EXCLUDED.old_price, new_price = EXCLUDED.new_price, old_stock = EXCLUDED.old_stock, new_stock = EXCLUDED.new_stock, category_id = EXCLUDED.category_id, brand_id = EXCLUDED.brand_id,
      reasons = EXCLUDED.reasons, search = EXCLUDED.search, rank = EXCLUDED.rank, selectable = EXCLUDED.selectable, selected = EXCLUDED.selected, decisions = EXCLUDED.decisions`
}

// ---- Écran de contrôle et journal -------------------------------------------

const PAGE = 40
const patterns = (query: string) => searchable(query).split(" ").filter(Boolean).slice(0, 8).map(word => "%" + word.replace(/[\\%_]/g, "\\$&") + "%")

const item = (row: Row) => ({
  key: row.key as string, kind: row.kind as Kind, productId: row.product_id as string | null, sku: row.sku as string | null, name: row.name as string, offer: row.offer as string | null,
  cheaper: number(row.cheaper), change: number(row.change), oldCost: number(row.old_cost), newCost: number(row.new_cost), oldPrice: number(row.old_price), newPrice: number(row.new_price),
  oldStock: number(row.old_stock), newStock: number(row.new_stock), categoryId: row.category_id as string | null, brandId: row.brand_id as string | null,
  reasons: row.reasons as string[], selectable: row.selectable as boolean, selected: row.selected as boolean, locked: row.locked as boolean, undone: row.undone as "restored" | "kept" | null,
})
const offerView = (row: Row) => ({
  ref: row.ref as string, supplier: row.supplier as SupplierId, date: row.day as string, sheet: row.sheet as string, row: Number(row.row_number), reference: row.reference as string,
  designation: row.designation as string, price: number(row.price), listPrice: number(row.list_price), availability: row.availability as string | null, issue: row.issue as string | null,
})

/** Une page de lignes d’un groupe, avec le décompte de tous les groupes. Après application, seules les lignes appliquées restent affichées. */
export async function readRun(id: string, { kind, query, page }: { kind: string | null; query: string; page: number }) {
  const [row] = await sql`SELECT * FROM supplier_runs WHERE id = ${id}`
  if (!row) throw new HttpError(404, "Mise à jour introuvable.")
  const [details] = await withLists([row])
  const draft = row.status === "draft", words = patterns(query)
  const [counts, [cheaper], [kept], [latest]] = await Promise.all([
    sql`SELECT kind, count(*)::int AS count, count(*) FILTER (WHERE selected)::int AS selected, count(*) FILTER (WHERE selectable)::int AS selectable
      FROM supplier_run_items WHERE run_id = ${id} AND (${draft} OR applied) GROUP BY kind`,
    sql`SELECT count(*)::int AS count, count(*) FILTER (WHERE selected)::int AS selected, count(*) FILTER (WHERE selectable)::int AS selectable
      FROM supplier_run_items WHERE run_id = ${id} AND (${draft} OR applied) AND cheaper IS NOT NULL`,
    sql`SELECT count(*)::int AS count, 0 AS selected, 0 AS selectable FROM supplier_run_items WHERE run_id = ${id} AND undone = 'kept'`,
    sql`SELECT id FROM supplier_runs WHERE status = 'applied' ORDER BY applied_at DESC LIMIT 1`,
  ])
  const [total] = await sql`SELECT count(*)::int AS count, count(*) FILTER (WHERE selected)::int AS selected, count(*) FILTER (WHERE selectable)::int AS selectable
    FROM supplier_run_items WHERE run_id = ${id} AND (${draft} OR applied) AND search LIKE ALL(${words}::text[])
      AND CASE ${kind}::text WHEN 'moinscher' THEN cheaper IS NOT NULL WHEN 'garde' THEN undone = 'kept' ELSE ${kind}::text IS NULL OR kind = ${kind} END`
  const pages = Math.max(1, Math.ceil(total.count / PAGE)), current = Math.min(Math.max(1, page), pages)
  const rows = await sql`SELECT i.*, l.product_id IS NOT NULL AS locked FROM supplier_run_items i LEFT JOIN supplier_locks l ON l.product_id = i.product_id
    WHERE i.run_id = ${id} AND (${draft} OR i.applied) AND i.search LIKE ALL(${words}::text[])
      AND CASE ${kind}::text WHEN 'moinscher' THEN i.cheaper IS NOT NULL WHEN 'garde' THEN i.undone = 'kept' ELSE ${kind}::text IS NULL OR i.kind = ${kind} END
    ORDER BY i.rank LIMIT ${PAGE} OFFSET ${(current - 1) * PAGE}`
  const refs = rows.flatMap(found => found.offers as string[]).map(ref => { const cut = ref.lastIndexOf(":"); return { list: ref.slice(0, cut), position: Number(ref.slice(cut + 1)) } })
  const offers = new Map((refs.length ? await sql`
    SELECT o.list_id || ':' || o.position AS ref, l.supplier, to_char(l.list_date, 'YYYY-MM-DD') AS day, o.sheet, o.row_number, o.reference, o.designation, o.price, o.list_price, o.availability, o.issue
    FROM jsonb_to_recordset(${JSON.stringify(refs)}::jsonb) AS w(list varchar, position int)
    JOIN supplier_offers o ON o.list_id = w.list AND o.position = w.position JOIN supplier_lists l ON l.id = o.list_id` : []).map(found => [found.ref as string, offerView(found)]))
  return {
    run: { ...details, canUndo: row.status === "applied" && latest?.id === id },
    groups: { ...Object.fromEntries(counts.map(({ kind: name, ...rest }) => [name, rest])), moinscher: cheaper, garde: kept } as Partial<Record<Kind | "moinscher" | "garde", { count: number; selected: number; selectable: number }>>,
    items: rows.map(found => ({ ...item(found), offers: (found.offers as string[]).flatMap(ref => offers.get(ref) ?? []).sort((a, b) => SUPPLIER_IDS.indexOf(a.supplier) - SUPPLIER_IDS.indexOf(b.supplier)) })),
    total: total as { count: number; selected: number; selectable: number }, page: current, pages,
  }
}
export type RunView = Awaited<ReturnType<typeof readRun>>
export type RunItem = RunView["items"][number]

export async function decide(id: string, input: Input<typeof schemas.decision>, email: string) {
  const [draft] = await sql`SELECT 1 FROM supplier_runs WHERE id = ${id} AND status = 'draft'`
  if (!draft) throw new HttpError(409, "Cette mise à jour n’est plus en préparation.")
  if (input.action === "select" || input.action === "select-all") {
    const keys = input.action === "select" ? input.keys : null, kind = input.action === "select" ? null : input.kind, words = input.action === "select" ? [] : patterns(input.query)
    await sql`UPDATE supplier_run_items SET selected = ${input.selected},
        decisions = decisions || jsonb_build_object('selected', ${input.selected}::boolean, 'kind', kind, 'price', new_price)
      WHERE run_id = ${id} AND selectable AND CASE WHEN ${keys}::text[] IS NOT NULL THEN key = ANY(${keys}::text[])
        ELSE (CASE WHEN ${kind}::text = 'moinscher' THEN cheaper IS NOT NULL ELSE kind = ${kind} END) AND search LIKE ALL(${words}::text[]) END`
    return
  }
  if (input.action === "link") {
    // Les fournisseurs concernés sont ceux des lignes proposées, relus en base.
    await sql`INSERT INTO supplier_links (supplier, reference_key, product_id, same, decided_by)
      SELECT DISTINCT l.supplier, o.reference_key, i.product_id, ${input.same}::boolean, ${email}::varchar
      FROM supplier_run_items i CROSS JOIN LATERAL jsonb_array_elements_text(i.offers) AS r(ref)
      JOIN supplier_offers o ON o.list_id || ':' || o.position = r.ref JOIN supplier_lists l ON l.id = o.list_id
      WHERE i.run_id = ${id} AND CASE WHEN ${input.keys}::text[] IS NULL THEN i.selected AND i.kind = 'rapprochement' ELSE i.key = ANY(${input.keys}::text[]) END AND i.product_id IS NOT NULL AND o.reference_key <> ''
        AND (i.kind = 'rapprochement' OR (NOT ${input.same}::boolean AND i.reasons ? 'lien'
          AND EXISTS (SELECT 1 FROM supplier_links k WHERE k.supplier = l.supplier AND k.reference_key = o.reference_key AND k.product_id = i.product_id AND k.same)))
      ON CONFLICT (supplier, reference_key, product_id) DO UPDATE SET same = EXCLUDED.same, decided_at = now(), decided_by = EXCLUDED.decided_by`
  } else {
    const change = input.action === "offer" ? { offer: input.offer, selected: undefined } : input.action === "category" ? { categoryId: input.id } : { brandId: input.id }
    await sql`UPDATE supplier_run_items SET decisions = (CASE WHEN ${input.action === "offer"} THEN decisions - 'selected' ELSE decisions END) || ${JSON.stringify(change)}::jsonb WHERE run_id = ${id} AND key = ${input.key}`
  }
  await refreshRun(id)
}

// ---- Application et annulation ----------------------------------------------

/**
 * Applique les lignes cochées en une seule instruction : tout est enregistré, ou rien. Les produits sont verrouillés puis
 * comparés aux valeurs affichées à l’écran ; si un seul a changé entre-temps, la comparaison est refaite et rien n’est modifié.
 * `comparedAt` et `count` décrivent l’écran que le propriétaire a validé.
 */
export async function applyRun(id: string, { comparedAt, count }: Input<typeof schemas.apply>, email: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      const [result] = await sql`
        WITH run AS MATERIALIZED (
          SELECT id FROM supplier_runs WHERE id = ${id} AND status = 'draft' AND date_trunc('milliseconds', compared_at) = ${comparedAt}::timestamptz FOR UPDATE
        ), wanted AS MATERIALIZED (
          SELECT i.* FROM supplier_run_items i JOIN run ON run.id = i.run_id WHERE i.selected AND i.selectable AND i.kind <> 'rapprochement'
        ), intact AS MATERIALIZED (
          SELECT p.id FROM products p JOIN wanted w ON w.product_id = p.id
          WHERE p.price = w.old_price AND p.cost_price IS NOT DISTINCT FROM w.old_cost AND COALESCE(p.stock_quantity, 0) = w.old_stock AND p.status <> 'archived' AND p.product_type = 'sale'
          ORDER BY p.id FOR UPDATE OF p
        ), counted AS MATERIALIZED (
          SELECT (SELECT count(*) FROM run)::int AS open, (SELECT count(*) FROM wanted)::int AS total,
            ((SELECT count(*) FROM wanted WHERE product_id IS NOT NULL) - (SELECT count(*) FROM intact))::int AS stale
        ), verdict AS MATERIALIZED (
          SELECT *, open = 1 AND stale = 0 AND total > 0 AND total = ${count}::int AS ok FROM counted
        ), changed AS (
          UPDATE products p SET price = w.new_price, cost_price = w.new_cost, stock_quantity = w.new_stock, updated_at = now()
          FROM wanted w, verdict v WHERE v.ok AND p.id = w.product_id RETURNING p.id
        ), fresh AS MATERIALIZED (
          SELECT w.key, 'prod-' || md5(w.run_id || w.key) AS id, 'EK-BTQ-' || lpad((last.rank + row_number() OVER (ORDER BY w.rank))::text, 4, '0') AS sku
          FROM wanted w, verdict v, (SELECT COALESCE(max(substring(sku FROM '^EK-BTQ-([0-9]{1,8})$')::int), 0) AS rank FROM products) last
          WHERE v.ok AND w.kind = 'nouveau'
        ), created AS (
          INSERT INTO products (id, name, slug, sku, description, category_id, brand_id, product_type, status, price, cost_price, stock_quantity)
          SELECT f.id, w.name, left(w.slug, 200) || '-' || lower(f.sku), f.sku, COALESCE(NULLIF(o.designation, ''), w.name) || E'\n\nRéférence fournisseur: ' || o.reference,
            c.id, b.id, 'sale', 'draft', w.new_price, w.new_cost, w.new_stock
          FROM fresh f JOIN wanted w ON w.key = f.key JOIN supplier_offers o ON o.list_id || ':' || o.position = w.offer
            LEFT JOIN categories c ON c.id = w.category_id LEFT JOIN brands b ON b.id = w.brand_id
          RETURNING id
        ), journal AS (
          UPDATE supplier_run_items i SET applied = true, product_id = COALESCE(f.id, w.product_id), sku = COALESCE(f.sku, w.sku)
          FROM wanted w LEFT JOIN fresh f ON f.key = w.key CROSS JOIN verdict v WHERE v.ok AND i.run_id = w.run_id AND i.key = w.key
        ), closed AS (
          UPDATE supplier_runs r SET status = 'applied', applied_at = now(), applied_by = ${email},
            summary = (SELECT jsonb_object_agg(kind, n) FROM (SELECT kind, count(*)::int AS n FROM wanted GROUP BY kind) groups)
          FROM verdict v WHERE r.id = ${id} AND v.ok RETURNING r.id
        )
        SELECT v.*, (SELECT count(*) FROM changed)::int AS changed, (SELECT count(*) FROM created)::int AS created FROM verdict v`
      if (!result.open) {
        const [still] = await sql`SELECT 1 FROM supplier_runs WHERE id = ${id} AND status = 'draft'`
        throw new HttpError(409, still ? "La comparaison a été refaite entre-temps. Rien n’a été appliqué : vérifiez-la à nouveau." : "Cette mise à jour a déjà été appliquée ou abandonnée.")
      }
      if (!result.total) throw new HttpError(409, "Aucune ligne n’est cochée.")
      if (result.stale) {
        await refreshRun(id)
        throw new HttpError(409, `Rien n’a été appliqué : ${result.stale} produit${result.stale > 1 ? "s ont" : " a"} été modifié${result.stale > 1 ? "s" : ""} dans la boutique depuis la comparaison. Elle vient d’être refaite, vérifiez-la.`)
      }
      if (!result.ok) throw new HttpError(409, "La sélection a changé dans une autre fenêtre. Rien n’a été appliqué : vérifiez-la à nouveau.")
      return { changed: result.changed as number, created: result.created as number }
    } catch (error) {
      // Un produit a pu être créé au même instant avec le même numéro.
      if (pgCode(error) !== UNIQUE_VIOLATION || attempt >= 3) throw error
    }
  }
}

/**
 * Remet les valeurs d’avant. Un produit dont le prix, le coût ou la disponibilité a changé depuis est laissé tel quel et signalé.
 * Un brouillon créé par la mise à jour est retiré s’il n’a pas été touché.
 */
export async function undoRun(id: string, email: string) {
  const [result] = await sql`
    WITH run AS MATERIALIZED (
      SELECT r.id, r.applied_at FROM supplier_runs r WHERE r.id = ${id} AND r.status = 'applied'
        AND NOT EXISTS (SELECT 1 FROM supplier_runs later WHERE later.status = 'applied' AND later.applied_at > r.applied_at) FOR UPDATE OF r
    ), done AS MATERIALIZED (
      SELECT i.*, run.applied_at FROM supplier_run_items i JOIN run ON run.id = i.run_id WHERE i.applied
    ), intact AS MATERIALIZED (
      SELECT p.id, d.key, d.kind FROM products p JOIN done d ON d.product_id = p.id
      WHERE p.price = d.new_price AND p.cost_price IS NOT DISTINCT FROM d.new_cost AND COALESCE(p.stock_quantity, 0) = d.new_stock
        AND (d.kind <> 'nouveau' OR (p.status = 'draft' AND p.updated_at = d.applied_at AND NOT EXISTS (SELECT 1 FROM order_items o WHERE o.product_id = p.id)))
      ORDER BY p.id FOR UPDATE OF p
    ), restored AS (
      UPDATE products p SET price = d.old_price, cost_price = d.old_cost, stock_quantity = d.old_stock, updated_at = now()
      FROM done d JOIN intact x ON x.key = d.key WHERE p.id = d.product_id AND d.kind <> 'nouveau' RETURNING p.id
    ), removed AS (
      DELETE FROM products p USING intact x WHERE p.id = x.id AND x.kind = 'nouveau' RETURNING p.id
    ), journal AS (
      UPDATE supplier_run_items i SET undone = CASE WHEN x.key IS NULL THEN 'kept' ELSE 'restored' END
      FROM done d LEFT JOIN intact x ON x.key = d.key WHERE i.run_id = d.run_id AND i.key = d.key
    ), closed AS (
      UPDATE supplier_runs r SET status = 'undone', undone_at = now(), undone_by = ${email} FROM run WHERE r.id = run.id RETURNING r.id
    )
    SELECT (SELECT count(*) FROM closed)::int AS closed, (SELECT count(*) FROM restored)::int AS restored, (SELECT count(*) FROM removed)::int AS removed,
      ((SELECT count(*) FROM done) - (SELECT count(*) FROM intact))::int AS kept`
  if (!result.closed) throw new HttpError(409, "Seule la dernière mise à jour appliquée peut être annulée.")
  await refreshDraft()
  return { restored: result.restored as number, removed: result.removed as number, kept: result.kept as number }
}

// ---- Prix verrouillés -------------------------------------------------------

export async function readLock(productId: string) {
  return { locked: (await sql`SELECT 1 FROM supplier_locks WHERE product_id = ${productId}`).length > 0 }
}
export async function setLock(productId: string, locked: boolean, email: string) {
  if (locked) await sql`INSERT INTO supplier_locks (product_id, locked_by) SELECT id, ${email}::varchar FROM products WHERE id = ${productId} ON CONFLICT DO NOTHING`
  else await sql`DELETE FROM supplier_locks WHERE product_id = ${productId}`
  await refreshDraft()
  return { locked }
}
