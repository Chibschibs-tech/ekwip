import "server-only"
import { unstable_cache } from "next/cache"
import { sql } from "../db"
import { rentoFamily } from "./rento"
import { facetsFrom, indexSpecs, offered, photosFirst, type Facet } from "./search"
import { presentProduct, searchWords } from "./names"
import { highlights, labelFor, specsOf } from "./specs"
import { searchable, splitSupplierReference } from "./text"

export type Ref = { name: string; slug: string }
export type Category = Ref & { id: string; description: string | null; image: string | null; order: number; count: number }
export type Brand = Ref & { id: string; description: string | null; logo: string | null; website: string | null; count: number }

/** Seules ces informations d’un produit peuvent atteindre le navigateur. Ni coût, ni fournisseur, ni stock chiffré. */
export type ProductSummary = {
  id: string
  slug: string
  name: string
  sku: string
  price: number
  compareAt: number | null
  image: string | null
  orderable: boolean
  /** Peut aussi se louer avec Rento : voir lib/catalogue/rento.ts. */
  rentable: boolean
  featured: boolean
  highlights: string[]
  category: Ref | null
  brand: Ref | null
}
export type ProductDetail = ProductSummary & {
  specs: string[]
  paragraphs: string[]
  images: string[]
  /** Caractéristiques comparables, enregistrées ou lues dans la désignation, dans l’ordre de la catégorie. */
  attributes: { id: string; name: string; value: string }[]
}

/** facets : les valeurs filtrables, { ram: ["16-go"] }. */
export type Entry = { detail: ProductDetail; index: string; facets: Record<string, string[]>; updatedAt: Date }
export type Catalogue = {
  entries: Entry[]
  bySlug: Map<string, Entry>
  facets: Facet[]
  categories: Category[]
  brands: Brand[]
}

const FRESH = 60_000
const STALE = 10 * 60_000
export const CATALOGUE_TAG = "catalogue"

type Shared = { snapshot?: { data: Catalogue; loadedAt: number; version: string }; loading?: { version: string; promise: Promise<Catalogue> } }
// Next compile chaque page à part : une variable de module ne serait pas partagée entre elles.
const shared: Shared = ((globalThis as { ekwipCatalogue?: Shared }).ekwipCatalogue ??= {})

// Une valeur gardée dans le cache de Next, commun à toutes les instances. Une modification dans
// l’administration l’efface (refreshShop) : chaque instance voit alors une nouvelle version et relit la base.
const readVersion = unstable_cache(async () => crypto.randomUUID() as string, ["catalogue-version"], { tags: [CATALOGUE_TAG] })

/**
 * Catalogue public, gardé une minute en mémoire par instance : environ 700 produits, une lecture
 * de base par minute au lieu d’une par visiteur. En cas de coupure de la base, la dernière version sert encore.
 */
export async function getCatalogue(): Promise<Catalogue> {
  const version = await readVersion().catch(() => "hors de Next") // tests et scripts
  const { snapshot } = shared
  const age = snapshot ? Date.now() - snapshot.loadedAt : Infinity
  const current = snapshot?.version === version
  if (snapshot && current && age < FRESH) return snapshot.data

  if (shared.loading?.version !== version) {
    const promise = load().then(data => {
      shared.snapshot = { data, loadedAt: Date.now(), version }
      return data
    }).finally(() => { if (shared.loading?.promise === promise) shared.loading = undefined })
    shared.loading = { version, promise }
  }
  const { promise } = shared.loading!
  if (!snapshot) return promise
  const refreshed = promise.catch(() => {
    console.warn("Ekwip: catalogue servi depuis la mémoire")
    return snapshot.data
  })
  // Un simple rafraîchissement ne fait pas attendre le visiteur ; une modification, si.
  return current && age < STALE ? snapshot.data : refreshed
}

const PLACEHOLDER = /^\/?placeholder|^\/images\/(macbook-pro|iphone|imac|dell-xps|logo-[a-z]+)\.png|via\.placeholder\.com|picsum\.photos/i

/** Une image enregistrée dans la base est servie par /media ; les visuels provisoires sont ignorés. */
export function publicImage(value: unknown, media: string): string | null {
  if (typeof value !== "string" || !value.trim()) return null
  if (value.startsWith("data:")) return media
  if (PLACEHOLDER.test(value)) return null
  return /^(https:\/\/|\/(?!\/))/.test(value) ? value : null
}

const asArray = (value: unknown): unknown[] => {
  if (typeof value === "string") { try { value = JSON.parse(value) } catch { return [] } }
  return Array.isArray(value) ? value : []
}

async function load(): Promise<Catalogue> {
  const [products, categories, brands, attributes] = await Promise.all([
    // Les colonnes sont nommées : une colonne interne ajoutée plus tard ne sera pas publiée par erreur.
    // Une image intégrée pèse jusqu’à 100 Ko : seul son préfixe est lu ici.
    sql`
      SELECT p.id, p.slug, p.name, p.sku, p.description, p.short_description, p.price, p.compare_at_price,
        p.category_id, p.brand_id, left(p.thumbnail, 500) AS thumbnail, p.stock_quantity, p.is_featured,
        p.attributes, p.updated_at,
        CASE WHEN jsonb_typeof(p.images) = 'array' THEN
          (SELECT jsonb_agg(left(value, 500) ORDER BY position)
           FROM jsonb_array_elements_text(p.images) WITH ORDINALITY AS i(value, position)) END AS images
      FROM products p LEFT JOIN categories c ON c.id = p.category_id
      WHERE p.status = 'active' AND p.product_type = 'sale' AND p.price > 0
      ORDER BY p.is_featured DESC NULLS LAST, c.sort_order ASC NULLS LAST, c.name ASC, p.name ASC`,
    sql`SELECT id, name, slug, description, left(image, 500) AS image, sort_order, updated_at
      FROM categories WHERE is_active = true ORDER BY sort_order ASC, name ASC`,
    sql`SELECT id, name, slug, description, left(logo, 500) AS logo, website, updated_at
      FROM brands WHERE is_active = true ORDER BY name ASC`,
    sql`SELECT id, name, slug, is_filterable, sort_order, categories FROM attributes`,
  ])

  const categoryById = new Map(categories.map(c => [c.id as string, c]))
  const brandById = new Map(brands.map(b => [b.id as string, b]))
  const facets = facetsFrom(attributes as Parameters<typeof facetsFrom>[0])
  const attributeName = new Map([...attributes.map(a => [a.id as string, a.name as string] as const), ...facets.map(f => [f.id, f.name] as const)])
  const sheetOrder = new Map([...new Set(products.map(p => p.category_id as string | null))].map(id => [id, offered(facets, id).map(facet => facet.id)]))
  const perCategory = new Map<string, number>()
  const perBrand = new Map<string, number>()

  const entries = photosFirst(products.map((p): Entry => {
    const category = categoryById.get(p.category_id)
    const brand = brandById.get(p.brand_id)
    if (category) perCategory.set(category.id, (perCategory.get(category.id) ?? 0) + 1)
    if (brand) perBrand.set(brand.id, (perBrand.get(brand.id) ?? 0) + 1)

    const text = presentProduct({ sku: p.sku, name: p.name, description: p.description })
    const version = new Date(p.updated_at).getTime().toString(36)
    const media = (index: number) => `/media/produit/${encodeURIComponent(p.id)}/${index}?v=${version}`
    const images = asArray(p.images).flatMap((value, index) => publicImage(value, media(index)) ?? [])
    const image = images[0] ?? publicImage(p.thumbnail, media(0))
    const computer = /ordinateur/i.test(category?.name ?? "")
    const price = Number(p.price)
    const compareAt = p.compare_at_price === null ? null : Number(p.compare_at_price)

    const designation = { ...text.designation, category: p.category_id }
    const specs = specsOf({ ...designation, stored: p.attributes })
    const order = sheetOrder.get(p.category_id) ?? []
    const place = (id: string) => { const index = order.indexOf(id); return index < 0 ? order.length : index }
    const characteristics = Object.entries(specs).sort(([a], [b]) => place(a) - place(b))
      .map(([id, value]) => ({ id, name: labelFor(id, p.category_id, attributeName.get(id) ?? id), value }))

    return {
      updatedAt: new Date(p.updated_at),
      index: searchable(text.name, searchWords(text.name), p.name, brand?.name, category?.name, p.sku,
        splitSupplierReference(p.description).text, text.reference, ...characteristics.map(item => item.value)),
      facets: indexSpecs(facets, characteristics),
      detail: {
        id: p.id, slug: p.slug, name: text.name, sku: p.sku, price,
        compareAt: compareAt && compareAt > price ? compareAt : null,
        image, orderable: Number(p.stock_quantity) > 0, featured: p.is_featured === true,
        rentable: rentoFamily({ name: p.name, category: category?.name ?? null, price }) !== null,
        highlights: computer ? highlights(designation, specs) : [],
        category: category ? { name: category.name, slug: category.slug } : null,
        brand: brand ? { name: brand.name, slug: brand.slug } : null,
        specs: text.specs, paragraphs: text.paragraphs,
        images: images.length ? images : image ? [image] : [],
        attributes: characteristics,
      },
    }
  }))

  const stamp = (row: { updated_at: string }) => new Date(row.updated_at).getTime().toString(36)
  return {
    entries, facets,
    bySlug: new Map(entries.map(entry => [entry.detail.slug, entry])),
    categories: categories.map(c => ({
      id: c.id, name: c.name, slug: c.slug, description: c.description, order: Number(c.sort_order ?? 0),
      image: publicImage(c.image, `/media/categorie/${encodeURIComponent(c.id)}/0?v=${stamp(c as any)}`),
      count: perCategory.get(c.id) ?? 0,
    })),
    brands: brands.map(b => ({
      id: b.id, name: b.name, slug: b.slug, description: b.description,
      website: /^https:\/\//.test(b.website ?? "") ? b.website : null,
      logo: publicImage(b.logo, `/media/marque/${encodeURIComponent(b.id)}/0?v=${stamp(b as any)}`),
      count: perBrand.get(b.id) ?? 0,
    })),
  }
}

export function toSummary({ specs, paragraphs, images, attributes, ...summary }: ProductDetail): ProductSummary {
  return summary
}
