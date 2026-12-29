import "server-only"
import type { z } from "zod"
import { publicImage } from "../catalogue/store"
import { generateId, sql, type Row } from "../db"
import { HttpError } from "../http"
import type * as schemas from "./schemas"

type Input<S extends z.ZodType> = z.output<S>
const missing = (what: string) => new HttpError(404, what + " introuvable.")

// --- Catégories et familles
const category = (c: Row) => ({
  id: c.id, name: c.name, slug: c.slug, description: c.description, image: c.image, familyId: c.family_id ?? null,
  order: Number(c.sort_order ?? 0), isActive: c.is_active, productCount: Number(c.product_count ?? 0),
})
export async function listCategories() {
  return (await sql`SELECT * FROM categories ORDER BY sort_order ASC, name ASC`).map(category)
}
export async function saveCategory(id: string | null, c: Input<typeof schemas.category>) {
  const [row] = id
    ? await sql`UPDATE categories SET name = ${c.name}, slug = ${c.slug}, description = ${c.description}, image = ${c.image},
        family_id = ${c.familyId}, sort_order = ${c.order}, is_active = ${c.isActive}, updated_at = now() WHERE id = ${id} RETURNING *`
    : await sql`INSERT INTO categories (id, name, slug, description, image, family_id, sort_order, is_active)
        VALUES (${generateId("cat")}, ${c.name}, ${c.slug}, ${c.description}, ${c.image}, ${c.familyId}, ${c.order}, ${c.isActive}) RETURNING *`
  if (!row) throw missing("Catégorie")
  return category(row)
}
export async function deleteCategory(id: string) {
  const [used] = await sql`SELECT count(*)::int AS count FROM products WHERE category_id = ${id}`
  if (used.count > 0) throw new HttpError(409, `Cette catégorie contient encore ${used.count} produit(s).`)
  if (!(await sql`DELETE FROM categories WHERE id = ${id} RETURNING id`).length) throw missing("Catégorie")
}
export async function listFamilies() {
  return (await sql`SELECT id, name, slug, sort_order FROM families WHERE is_active = true ORDER BY sort_order ASC, name ASC`)
    .map(f => ({ id: f.id, name: f.name, slug: f.slug, order: Number(f.sort_order ?? 0) }))
}

// --- Marques
const brand = (b: Row) => ({
  id: b.id, name: b.name, slug: b.slug, description: b.description, logo: b.logo, website: b.website,
  isActive: b.is_active, productCount: Number(b.product_count ?? 0),
})
export async function listBrands() {
  return (await sql`SELECT * FROM brands ORDER BY name ASC`).map(brand)
}
export async function saveBrand(id: string | null, b: Input<typeof schemas.brand>) {
  const [row] = id
    ? await sql`UPDATE brands SET name = ${b.name}, slug = ${b.slug}, description = ${b.description}, logo = ${b.logo},
        website = ${b.website}, is_active = ${b.isActive}, updated_at = now() WHERE id = ${id} RETURNING *`
    : await sql`INSERT INTO brands (id, name, slug, description, logo, website, is_active)
        VALUES (${generateId("brand")}, ${b.name}, ${b.slug}, ${b.description}, ${b.logo}, ${b.website}, ${b.isActive}) RETURNING *`
  if (!row) throw missing("Marque")
  return brand(row)
}
export async function deleteBrand(id: string) {
  const [used] = await sql`SELECT count(*)::int AS count FROM products WHERE brand_id = ${id}`
  if (used.count > 0) throw new HttpError(409, `Cette marque contient encore ${used.count} produit(s).`)
  if (!(await sql`DELETE FROM brands WHERE id = ${id} RETURNING id`).length) throw missing("Marque")
}

// --- Attributs
const attribute = (a: Row) => ({
  id: a.id, name: a.name, slug: a.slug, type: a.type, values: Array.isArray(a.values) ? a.values : [],
  isRequired: a.is_required === true, isFilterable: a.is_filterable !== false, isVariation: a.is_variation === true,
  order: Number(a.sort_order ?? 0), categories: Array.isArray(a.categories) ? a.categories : [],
})
export async function listAttributes() {
  return (await sql`SELECT * FROM attributes ORDER BY sort_order ASC, name ASC`).map(attribute)
}
export async function saveAttribute(id: string | null, a: Input<typeof schemas.attribute>) {
  const values = JSON.stringify(a.values), categories = JSON.stringify(a.categories)
  const [row] = id
    ? await sql`UPDATE attributes SET name = ${a.name}, slug = ${a.slug}, type = ${a.type}, values = ${values}::jsonb,
        is_required = ${a.isRequired}, is_filterable = ${a.isFilterable}, is_variation = ${a.isVariation}, sort_order = ${a.order},
        categories = ${categories}::jsonb, updated_at = now() WHERE id = ${id} RETURNING *`
    : await sql`INSERT INTO attributes (id, name, slug, type, values, is_required, is_filterable, is_variation, sort_order, categories)
        VALUES (${generateId("attr")}, ${a.name}, ${a.slug}, ${a.type}, ${values}::jsonb, ${a.isRequired}, ${a.isFilterable},
          ${a.isVariation}, ${a.order}, ${categories}::jsonb) RETURNING *`
  if (!row) throw missing("Attribut")
  return attribute(row)
}
export async function deleteAttribute(id: string) {
  if (!(await sql`DELETE FROM attributes WHERE id = ${id} RETURNING id`).length) throw missing("Attribut")
}

// --- Bannières
const banner = (b: Row) => ({
  id: b.id, title: b.title, description: b.description, image: b.image, mobileImage: b.mobile_image ?? null,
  isMobileEnabled: b.is_mobile_enabled === true, link: b.link, buttonText: b.button_text, position: b.position,
  order: Number(b.sort_order ?? 0), startDate: b.start_date, endDate: b.end_date, isActive: b.is_active,
})
export type BannerRow = ReturnType<typeof banner>
export async function listBanners() {
  return (await sql`SELECT * FROM banners ORDER BY position ASC, sort_order ASC, created_at DESC`).map(banner)
}
export async function saveBanner(id: string | null, b: Input<typeof schemas.banner>) {
  const [row] = id
    ? await sql`UPDATE banners SET title = ${b.title}, description = ${b.description}, image = ${b.image}, mobile_image = ${b.mobileImage},
        is_mobile_enabled = ${b.isMobileEnabled}, link = ${b.link}, button_text = ${b.buttonText}, position = ${b.position},
        sort_order = ${b.order}, start_date = COALESCE(${b.startDate}::timestamptz, start_date), end_date = ${b.endDate}::timestamptz,
        is_active = ${b.isActive}, updated_at = now() WHERE id = ${id} RETURNING *`
    : await sql`INSERT INTO banners (id, title, description, image, mobile_image, is_mobile_enabled, link, button_text, position,
          sort_order, start_date, end_date, is_active)
        VALUES (${generateId("banner")}, ${b.title}, ${b.description}, ${b.image}, ${b.mobileImage}, ${b.isMobileEnabled}, ${b.link},
          ${b.buttonText}, ${b.position}, ${b.order}, COALESCE(${b.startDate}::timestamptz, now()), ${b.endDate}::timestamptz, ${b.isActive}) RETURNING *`
  if (!row) throw missing("Bannière")
  return banner(row)
}
export async function deleteBanner(id: string) {
  if (!(await sql`DELETE FROM banners WHERE id = ${id} RETURNING id`).length) throw missing("Bannière")
}

export type PublicBanner = { id: string; title: string; description: string | null; image: string | null; mobileImage: string | null; link: string | null; buttonText: string | null; endDate: string | null }
/** Slides de la boutique visibles aujourd’hui. Sans image, une slide montre le produit de son lien. */
export async function shopBanners(): Promise<PublicBanner[]> {
  const rows = await sql`SELECT id, title, description, left(image, 500) AS image, left(mobile_image, 500) AS mobile_image,
      is_mobile_enabled, link, button_text, end_date, updated_at FROM banners
    WHERE position = 'boutique' AND is_active = true AND (start_date IS NULL OR start_date <= now()) AND (end_date IS NULL OR end_date >= now())
    ORDER BY sort_order ASC, created_at DESC LIMIT 12`
  return rows.map(b => {
    const media = (index: number) => `/media/banniere/${encodeURIComponent(b.id)}/${index}?v=${new Date(b.updated_at).getTime().toString(36)}`
    return { id: b.id, title: b.title, description: b.description, image: publicImage(b.image, media(0)), link: b.link, buttonText: b.button_text,
      mobileImage: b.is_mobile_enabled ? publicImage(b.mobile_image, media(1)) : null, endDate: b.end_date ? new Date(b.end_date).toISOString() : null }
  })
}
