import "server-only"
import { publicImage } from "../catalogue/store"
import { generateId, sql, type Row } from "../db"
import { HttpError } from "../http"
import { slugify, type ProductInput } from "./schemas"

const number = (value: unknown) => (value === null || value === undefined ? null : Number(value))

export function serializeProduct(p: Row) {
  return {
    id: p.id, name: p.name, slug: p.slug, sku: p.sku,
    description: p.description ?? "", shortDescription: p.short_description ?? "",
    categoryId: p.category_id, categoryName: p.category_name ?? null,
    brandId: p.brand_id, brandName: p.brand_name ?? null,
    productType: p.product_type, status: p.status,
    price: Number(p.price), compareAtPrice: number(p.compare_at_price), costPrice: number(p.cost_price),
    images: Array.isArray(p.images) ? p.images : [], thumbnail: p.thumbnail,
    stockQuantity: Number(p.stock_quantity ?? 0), lowStockThreshold: Number(p.low_stock_threshold ?? 5),
    attributes: p.attributes && typeof p.attributes === "object" ? p.attributes : {},
    isFeatured: p.is_featured === true, rentalDurations: Array.isArray(p.rental_durations) ? p.rental_durations : [],
    createdAt: p.created_at, updatedAt: p.updated_at,
  }
}

/** Liste sans les images intégrées : une adresse /media les remplace. */
export async function listProducts() {
  const rows = await sql`
    SELECT p.id, p.name, p.slug, p.sku, p.category_id, p.brand_id, p.product_type, p.status, p.price, p.compare_at_price,
      p.cost_price, p.stock_quantity, p.low_stock_threshold, p.is_featured, p.created_at, p.updated_at,
      left(COALESCE(p.images->>0, p.thumbnail), 500) AS image, c.name AS category_name, b.name AS brand_name
    FROM products p LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN brands b ON b.id = p.brand_id
    ORDER BY p.created_at DESC, p.name ASC`
  return rows.map(({ image, ...row }) => ({
    ...serializeProduct(row),
    thumbnail: publicImage(image, `/media/produit/${encodeURIComponent(row.id)}/0?v=${new Date(row.updated_at).getTime().toString(36)}`),
  }))
}

export async function findProduct(id: string) {
  const [row] = await sql`
    SELECT p.*, c.name AS category_name, b.name AS brand_name
    FROM products p LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN brands b ON b.id = p.brand_id
    WHERE p.id = ${id}`
  if (!row) throw new HttpError(404, "Produit introuvable.")
  return serializeProduct(row)
}

export type AdminProduct = ReturnType<typeof serializeProduct>

/** La colonne thumbnail est limitée à 500 caractères : une image intégrée reste dans images et passe par /media. */
const thumbnail = (images: string[]) => (images[0] && !images[0].startsWith("data:") && images[0].length <= 500 ? images[0] : null)

async function freeSlug(wanted: string, exceptId: string) {
  const base = wanted || "produit"
  const taken = new Set((await sql<{ slug: string }>`
    SELECT slug FROM products WHERE (slug = ${base} OR slug LIKE ${base + "-%"}) AND id <> ${exceptId}`).map(row => row.slug))
  if (!taken.has(base)) return base
  for (let i = 2; ; i++) if (!taken.has(`${base}-${i}`)) return `${base}-${i}`
}

export async function createProduct(p: ProductInput) {
  const id = generateId("prod")
  await sql`
    INSERT INTO products (id, name, slug, sku, description, short_description, category_id, brand_id, product_type, status,
      price, compare_at_price, cost_price, images, thumbnail, stock_quantity, low_stock_threshold, attributes, is_featured, rental_durations)
    VALUES (${id}, ${p.name}, ${await freeSlug(p.slug, id)}, ${p.sku}, ${p.description}, ${p.shortDescription},
      ${p.categoryId}, ${p.brandId}, ${p.productType}, ${p.status}, ${p.price}, ${p.compareAtPrice}, ${p.costPrice},
      ${JSON.stringify(p.images)}::jsonb, ${thumbnail(p.images)}, ${p.stockQuantity}, ${p.lowStockThreshold},
      ${JSON.stringify(p.attributes)}::jsonb, ${p.isFeatured}, ${p.rentalDurations?.length ? JSON.stringify(p.rentalDurations) : null}::jsonb)`
  await refreshCounts()
  return findProduct(id)
}

export async function updateProduct(id: string, p: ProductInput) {
  const [row] = await sql`
    UPDATE products SET name = ${p.name}, slug = ${await freeSlug(p.slug, id)}, sku = ${p.sku},
      description = ${p.description}, short_description = ${p.shortDescription},
      category_id = ${p.categoryId}, brand_id = ${p.brandId}, product_type = ${p.productType}, status = ${p.status},
      price = ${p.price}, compare_at_price = ${p.compareAtPrice}, cost_price = ${p.costPrice},
      images = ${JSON.stringify(p.images)}::jsonb, thumbnail = ${thumbnail(p.images)},
      stock_quantity = ${p.stockQuantity}, low_stock_threshold = ${p.lowStockThreshold},
      attributes = ${JSON.stringify(p.attributes)}::jsonb, is_featured = ${p.isFeatured},
      rental_durations = ${p.rentalDurations?.length ? JSON.stringify(p.rentalDurations) : null}::jsonb, updated_at = now()
    WHERE id = ${id} RETURNING id`
  if (!row) throw new HttpError(404, "Produit introuvable.")
  await refreshCounts()
  return findProduct(id)
}

export async function deleteProduct(id: string) {
  const [row] = await sql`DELETE FROM products WHERE id = ${id} RETURNING id`
  if (!row) throw new HttpError(404, "Produit introuvable.")
  await refreshCounts()
}

export async function changeProducts(ids: string[], change: { status?: string; categoryId?: string; isFeatured?: boolean }) {
  const rows = await sql`
    UPDATE products SET status = COALESCE(${change.status ?? null}, status), category_id = COALESCE(${change.categoryId ?? null}, category_id),
      is_featured = COALESCE(${change.isFeatured ?? null}::boolean, is_featured), updated_at = now()
    WHERE id = ANY(${ids}) RETURNING id`
  await refreshCounts()
  return rows.length
}

export async function refreshCounts() {
  await sql`UPDATE categories c SET product_count = n.count FROM (
      SELECT c2.id, count(p.id)::int AS count FROM categories c2
      LEFT JOIN products p ON p.category_id = c2.id AND p.status = 'active' GROUP BY c2.id) n
    WHERE n.id = c.id AND c.product_count IS DISTINCT FROM n.count`
  await sql`UPDATE brands b SET product_count = n.count FROM (
      SELECT b2.id, count(p.id)::int AS count FROM brands b2
      LEFT JOIN products p ON p.brand_id = b2.id AND p.status = 'active' GROUP BY b2.id) n
    WHERE n.id = b.id AND b.product_count IS DISTINCT FROM n.count`
}

// ---- Import et export -------------------------------------------------------

/** Intitulés acceptés pour chaque colonne. L’export utilise le premier : un fichier exporté peut être réimporté. */
export const COLUMNS = {
  sku: ["SKU", "Référence", "Reference"],
  name: ["Nom", "Désignation", "Designation", "Name"],
  description: ["Description"],
  shortDescription: ["Description courte", "shortDescription"],
  categoryName: ["Catégorie", "Categorie", "Category", "categoryName"],
  brandName: ["Marque", "Brand", "brandName"],
  productType: ["Type", "productType"],
  price: ["Prix HT", "Prix", "Price", "Prix de vente HT"],
  compareAtPrice: ["Prix barré HT", "compareAtPrice"],
  costPrice: ["Prix d'achat HT", "Prix d’achat HT", "Prix d'achat", "Prix achat", "Prix revendeur HT", "costPrice"],
  stockQuantity: ["Stock", "Quantité", "stockQuantity"],
  lowStockThreshold: ["Seuil stock bas", "Seuil stock", "lowStockThreshold"],
  status: ["Statut", "Status"],
  images: ["Images"],
} as const
type Column = keyof typeof COLUMNS
export type SheetRow = Record<string, string | number | boolean | null | undefined>

const normalizeHeader = (value: string) => slugify(value)
const HEADERS = new Map(Object.entries(COLUMNS).flatMap(([key, names]) => names.map(name => [normalizeHeader(name), key as Column])))

/** Ne garde que les colonnes reconnues et remplies : une colonne absente du fichier ne modifie rien. */
export function readSheetRow(row: SheetRow) {
  const values: Partial<Record<Column, string>> = {}
  for (const [header, value] of Object.entries(row)) {
    const key = HEADERS.get(normalizeHeader(header))
    const text = value === null || value === undefined ? "" : String(value).trim()
    if (key && text !== "" && values[key] === undefined) values[key] = text
  }
  return values
}

export function parseAmount(value: string | undefined): number | null {
  if (value === undefined) return null
  let text = value.replace(/[\s\u00a0\u202f]|dh|mad/gi, "")
  // « 1.234,50 » et « 1 234,50 » comme « 1,234.50 »
  text = text.lastIndexOf(",") > text.lastIndexOf(".") ? text.replace(/\./g, "").replace(",", ".") : text.replace(/,/g, "")
  const amount = Number(text)
  return text !== "" && Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) / 100 : null
}

const STATUS: Record<string, "active" | "draft" | "archived"> = { active: "active", actif: "active", draft: "draft", brouillon: "draft", archived: "archived", archive: "archived" }
const TYPES: Record<string, "sale" | "rent"> = { sale: "sale", vente: "sale", rent: "rent", location: "rent" }

type ImportOptions = { productType: "sale" | "rent"; status: "active" | "draft" | "archived"; createBrands: boolean }

export async function importProducts(rows: SheetRow[], firstRow: number, options: ImportOptions) {
  const result = { created: 0, updated: 0, errors: [] as { row: number; sku: string; error: string }[] }
  const categories = new Map((await sql`SELECT id, name, slug FROM categories`)
    .flatMap(c => [[slugify(c.name), c.id], [slugify(c.slug), c.id]] as [string, string][]))
  const brands = new Map((await sql`SELECT id, name FROM brands`).map(b => [slugify(b.name), b.id as string]))

  for (const [index, raw] of rows.entries()) {
    const row = readSheetRow(raw)
    const sku = row.sku ?? ""
    try {
      if (!sku) throw new HttpError(400, "Référence (SKU) manquante")
      const price = parseAmount(row.price)
      if (row.price !== undefined && !price) throw new HttpError(400, "Prix HT illisible")

      const categoryId = row.categoryName ? categories.get(slugify(row.categoryName)) : undefined
      if (row.categoryName && !categoryId) throw new HttpError(400, `Catégorie inconnue : ${row.categoryName}`)
      let brandId = row.brandName ? brands.get(slugify(row.brandName)) : undefined
      if (row.brandName && !brandId) {
        if (!options.createBrands) throw new HttpError(400, `Marque inconnue : ${row.brandName}`)
        brandId = generateId("brand")
        await sql`INSERT INTO brands (id, name, slug, is_active) VALUES (${brandId}, ${row.brandName.slice(0, 255)}, ${slugify(row.brandName)}, true)`
        brands.set(slugify(row.brandName), brandId)
      }
      const images = row.images?.split(/[,\n]/).map(item => item.trim()).filter(item => /^(https:\/\/|\/(?!\/))\S+$/.test(item)).slice(0, 10)
      const status = row.status ? STATUS[slugify(row.status)] : undefined
      const type = row.productType ? TYPES[slugify(row.productType)] : undefined
      const integer = (value: string | undefined) => (value !== undefined && /^\d{1,6}$/.test(value) ? Number(value) : null)

      const [existing] = await sql`SELECT id FROM products WHERE sku = ${sku}`
      if (existing) {
        await sql`
          UPDATE products SET
            name = COALESCE(${row.name?.slice(0, 255) ?? null}, name),
            description = COALESCE(${row.description ?? null}, description),
            short_description = COALESCE(${row.shortDescription ?? null}, short_description),
            category_id = COALESCE(${categoryId ?? null}, category_id),
            brand_id = COALESCE(${brandId ?? null}, brand_id),
            product_type = COALESCE(${type ?? null}, product_type),
            status = COALESCE(${status ?? null}, status),
            price = COALESCE(${price}::numeric, price),
            compare_at_price = COALESCE(${parseAmount(row.compareAtPrice)}::numeric, compare_at_price),
            cost_price = COALESCE(${parseAmount(row.costPrice)}::numeric, cost_price),
            stock_quantity = COALESCE(${integer(row.stockQuantity)}::int, stock_quantity),
            low_stock_threshold = COALESCE(${integer(row.lowStockThreshold)}::int, low_stock_threshold),
            images = COALESCE(${images?.length ? JSON.stringify(images) : null}::jsonb, images),
            thumbnail = COALESCE(${images?.length ? thumbnail(images) : null}, thumbnail),
            updated_at = now()
          WHERE id = ${existing.id}`
        result.updated++
      } else {
        if (!row.name) throw new HttpError(400, "Nom manquant")
        if (!price) throw new HttpError(400, "Prix HT manquant")
        const id = generateId("prod")
        await sql`
          INSERT INTO products (id, name, slug, sku, description, short_description, category_id, brand_id, product_type, status,
            price, compare_at_price, cost_price, images, thumbnail, stock_quantity, low_stock_threshold)
          VALUES (${id}, ${row.name.slice(0, 255)}, ${await freeSlug(slugify(row.name), id)}, ${sku.slice(0, 100)}, ${row.description ?? null},
            ${row.shortDescription ?? null}, ${categoryId ?? null}, ${brandId ?? null}, ${type ?? options.productType}, ${status ?? options.status},
            ${price}, ${parseAmount(row.compareAtPrice)}, ${parseAmount(row.costPrice)}, ${JSON.stringify(images ?? [])}::jsonb,
            ${thumbnail(images ?? [])}, ${integer(row.stockQuantity) ?? 0}, ${integer(row.lowStockThreshold) ?? 5})`
        result.created++
      }
    } catch (error) {
      if (!(error instanceof HttpError)) console.error("Ekwip: import", error)
      result.errors.push({ row: firstRow + index, sku: sku || "—", error: error instanceof HttpError ? error.message : "Ligne refusée par la base" })
    }
  }
  await refreshCounts()
  return result
}

export async function exportProducts(filters: { productType: string | null; categoryId: string | null; status: string | null }) {
  const rows = await sql`
    SELECT p.*, c.name AS category_name, b.name AS brand_name
    FROM products p LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN brands b ON b.id = p.brand_id
    WHERE (${filters.productType}::text IS NULL OR p.product_type = ${filters.productType})
      AND (${filters.categoryId}::text IS NULL OR p.category_id = ${filters.categoryId})
      AND (${filters.status}::text IS NULL OR p.status = ${filters.status})
    ORDER BY p.sku ASC`
  const values: Record<Column, (p: Row) => string | number> = {
    sku: p => p.sku, name: p => p.name, description: p => p.description ?? "", shortDescription: p => p.short_description ?? "",
    categoryName: p => p.category_name ?? "", brandName: p => p.brand_name ?? "", productType: p => p.product_type,
    price: p => Number(p.price), compareAtPrice: p => number(p.compare_at_price) ?? "", costPrice: p => number(p.cost_price) ?? "",
    stockQuantity: p => Number(p.stock_quantity ?? 0), lowStockThreshold: p => Number(p.low_stock_threshold ?? 5), status: p => p.status,
    // Les images intégrées restent en base : une cellule Excel ne peut pas les contenir.
    images: p => (Array.isArray(p.images) ? p.images : []).filter((image: unknown) => typeof image === "string" && !image.startsWith("data:")).join(", "),
  }
  return rows.map(row => Object.fromEntries(Object.entries(COLUMNS).map(([key, [header]]) => [header, values[key as Column](row)])))
}
