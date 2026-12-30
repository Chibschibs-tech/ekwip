import "server-only"
import PLAN from "../../data/classement.json"
import { pgCode, sql, UNDEFINED_TABLE } from "../db"

/**
 * Classement proposé : produits dans la bonne catégorie, marques manquantes complétées.
 * Un produit reclassé à la main n’est jamais déplacé, et tout peut être annulé.
 */
type Change = { sku: string; from: string | null; to: string }
type Planned = { category?: string[]; brand?: (string | null)[] }
const products = Object.entries(PLAN.products as Record<string, Planned>)
const changes = (field: keyof Planned): Change[] => products.flatMap(([sku, plan]) => (plan[field] ? [{ sku, from: plan[field][0], to: plan[field][1]! }] : []))
const CATEGORIES = changes("category"), BRANDS = changes("brand")

const prepare = () => sql`CREATE TABLE IF NOT EXISTS classement_moves (
  product_id VARCHAR(50) NOT NULL REFERENCES products(id) ON DELETE CASCADE, field VARCHAR(10) NOT NULL,
  before_id VARCHAR(50), after_id VARCHAR(50) NOT NULL, moved_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (product_id, field))`

export async function classementState() {
  let done: { field: string; count: number }[] = []
  try {
    done = await sql<{ field: string; count: number }>`SELECT field, count(*)::int AS count FROM classement_moves GROUP BY field`
  } catch (error) {
    if (pgCode(error) !== UNDEFINED_TABLE) throw error
  }
  const count = (field: string) => done.find(row => row.field === field)?.count ?? 0
  // Produits encore à l’endroit d’origine : les autres ont été classés depuis, ici ou à la main.
  const [waiting] = await sql`
    SELECT (SELECT count(*)::int FROM jsonb_to_recordset(${JSON.stringify(CATEGORIES)}::jsonb) AS r(sku text, "from" text, "to" text)
        JOIN products p ON p.sku = r.sku AND p.category_id = r."from") AS categories,
      (SELECT count(*)::int FROM jsonb_to_recordset(${JSON.stringify(BRANDS)}::jsonb) AS r(sku text, "from" text, "to" text)
        JOIN products p ON p.sku = r.sku LEFT JOIN brands b ON b.id = p.brand_id WHERE b.slug IS NOT DISTINCT FROM r."from") AS brands`
  return {
    waiting: { categories: Number(waiting.categories), brands: Number(waiting.brands) },
    done: { categories: count("categorie"), brands: count("marque") },
    created: PLAN.categories.map(({ name }) => name),
  }
}

export async function applyClassement() {
  await prepare()
  await sql`INSERT INTO categories (id, name, slug, description, family_id, sort_order, is_active)
    SELECT r.id, r.name, r.slug, r.description, (SELECT f.id FROM families f WHERE f.id = r.family), r."order", true
    FROM jsonb_to_recordset(${JSON.stringify(PLAN.categories)}::jsonb) AS r(id text, name text, slug text, description text, family text, "order" int) ON CONFLICT DO NOTHING`
  // Une nouvelle catégorie reprend les filtres de celle d’où viennent ses produits.
  await sql`WITH heirs AS (SELECT * FROM jsonb_to_recordset(${JSON.stringify(PLAN.categories)}::jsonb) AS r(id text, "filtersFrom" text)),
      added AS (SELECT a.id, jsonb_agg(h.id) AS list FROM attributes a JOIN heirs h ON a.categories ? h."filtersFrom" AND NOT a.categories ? h.id GROUP BY a.id)
    UPDATE attributes a SET categories = a.categories || added.list, updated_at = now() FROM added WHERE a.id = added.id`
  await arrange(0, 1)
  await sql`WITH plan AS (SELECT * FROM jsonb_to_recordset(${JSON.stringify(CATEGORIES)}::jsonb) AS r(sku text, "from" text, "to" text)),
      moved AS (UPDATE products p SET category_id = plan."to", updated_at = now() FROM plan
        WHERE p.sku = plan.sku AND p.category_id = plan."from" AND EXISTS (SELECT 1 FROM categories c WHERE c.id = plan."to") RETURNING p.id, plan."from", plan."to")
    INSERT INTO classement_moves (product_id, field, before_id, after_id) SELECT id, 'categorie', "from", "to" FROM moved
    ON CONFLICT (product_id, field) DO UPDATE SET before_id = EXCLUDED.before_id, after_id = EXCLUDED.after_id, moved_at = now()`

  const brands = Object.entries(PLAN.brands).map(([slug, name]) => ({ id: "brand-" + slug, slug, name }))
  await sql`INSERT INTO brands (id, name, slug, is_active) SELECT r.id, r.name, r.slug, true
    FROM jsonb_to_recordset(${JSON.stringify(brands)}::jsonb) AS r(id text, name text, slug text)
    WHERE NOT EXISTS (SELECT 1 FROM brands b WHERE b.slug = r.slug OR lower(b.name) = lower(r.name)) ON CONFLICT DO NOTHING`
  await sql`WITH plan AS (SELECT * FROM jsonb_to_recordset(${JSON.stringify(BRANDS)}::jsonb) AS r(sku text, "from" text, "to" text)),
      target AS (SELECT p.id, p.brand_id AS before_id, wanted.id AS after_id FROM plan JOIN products p ON p.sku = plan.sku
        JOIN brands wanted ON wanted.slug = plan."to" LEFT JOIN brands b ON b.id = p.brand_id WHERE b.slug IS NOT DISTINCT FROM plan."from"),
      moved AS (UPDATE products p SET brand_id = target.after_id, updated_at = now() FROM target WHERE p.id = target.id RETURNING p.id, target.before_id, target.after_id)
    INSERT INTO classement_moves (product_id, field, before_id, after_id) SELECT id, 'marque', before_id, after_id FROM moved
    ON CONFLICT (product_id, field) DO UPDATE SET before_id = EXCLUDED.before_id, after_id = EXCLUDED.after_id, moved_at = now()`
  // « LOGITECH » devient « Logitech ». Un nom déjà corrigé à la main ne change pas.
  await sql`UPDATE brands b SET name = r.value, updated_at = now() FROM jsonb_each_text(${JSON.stringify(PLAN.names)}::jsonb) AS r WHERE b.slug = r.key AND b.name = upper(r.value)`
  await recount()
  return classementState()
}

/** Remet catégories et marques d’avant. Un produit reclassé depuis garde sa place. */
export async function undoClassement() {
  await prepare()
  await sql`WITH back AS (DELETE FROM classement_moves WHERE field = 'categorie' RETURNING product_id, before_id, after_id)
    UPDATE products p SET category_id = back.before_id, updated_at = now() FROM back WHERE p.id = back.product_id AND p.category_id = back.after_id`
  await sql`WITH back AS (DELETE FROM classement_moves WHERE field = 'marque' RETURNING product_id, before_id, after_id)
    UPDATE products p SET brand_id = back.before_id, updated_at = now() FROM back WHERE p.id = back.product_id AND p.brand_id = back.after_id`
  await arrange(1, 0)
  // Les catégories et marques créées ici disparaissent si elles sont restées vides.
  await sql`WITH gone AS (DELETE FROM categories c WHERE c.id = ANY(${PLAN.categories.map(({ id }) => id)}) AND NOT EXISTS (SELECT 1 FROM products p WHERE p.category_id = c.id) RETURNING c.id::text AS id),
      list AS (SELECT array_agg(id) AS ids FROM gone)
    UPDATE attributes a SET categories = a.categories - list.ids, updated_at = now() FROM list WHERE list.ids IS NOT NULL AND a.categories ?| list.ids`
  await sql`DELETE FROM brands b WHERE b.id = ANY(${Object.keys(PLAN.brands).map(slug => "brand-" + slug)}) AND NOT EXISTS (SELECT 1 FROM products p WHERE p.brand_id = b.id)`
  await recount()
  return classementState()
}

/** Ordre et texte des catégories existantes, dans un sens ou dans l’autre. Une valeur changée à la main reste. */
const arrange = (from: 0 | 1, to: 0 | 1) => sql`UPDATE categories c SET updated_at = now(),
    sort_order = CASE WHEN c.sort_order = r.order_from THEN r.order_to ELSE c.sort_order END,
    description = CASE WHEN c.description IS NOT DISTINCT FROM r.text_from THEN r.text_to ELSE c.description END
  FROM jsonb_to_recordset(${JSON.stringify(PLAN.existing.map(item => ({
    id: item.id, order_from: item.order[from], order_to: item.order[to], text_from: item.description[from], text_to: item.description[to] })))}::jsonb)
    AS r(id text, order_from int, order_to int, text_from text, text_to text) WHERE c.id = r.id`

const recount = () => sql`UPDATE categories c SET product_count = (SELECT count(*) FROM products p WHERE p.category_id = c.id AND p.status = 'active')`
