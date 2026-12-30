import "server-only"
import { publicImage } from "../../catalogue/store"
import { presentProduct } from "../../catalogue/names"
import { splitSupplierReference } from "../../catalogue/text"
import { sql } from "../../db"
import { HttpError } from "../../http"
import { preparePhoto } from "../fiches/photos"
import { lookups } from "../fiches/references"

/** Provenance gardée avec chaque photo : elle permet de retirer d’un coup celles dont l’accord prendrait fin. */
export const ORIGINS = ["marque", "distributeur", "ekwip"] as const
export type Origin = (typeof ORIGINS)[number]

/** Adresse publique. Distincte de /media/fiche : « Compléter les fiches » ne touche pas à ces photos. */
const address = (id: string) => `/media/photo/${id}/0`
const visible = (images: unknown) => (Array.isArray(images) ? images : []).filter(image => publicImage(typeof image === "string" ? image.slice(0, 500) : null, "ok") !== null)

/** « Y25-25 (66AA-GAC6-WW) » contient deux références utilisables. */
export function codesOf(product: { name: string; sku: string; description: string | null; brand: string | null }) {
  const reference = splitSupplierReference(product.description).reference
  const inside = reference ? [...reference.matchAll(/\(([^()]{4,})\)/g)].map(match => match[1]) : []
  return [...new Set([reference?.split(/\s+\(/)[0].trim(), ...inside, ...lookups(product).map(item => item.code), product.sku].filter((code): code is string => Boolean(code)))]
}

export async function listPhotoProducts() {
  const rows = await sql`
    SELECT p.id, p.name, p.sku, p.description, p.thumbnail, c.name AS category, b.name AS brand,
      -- Le début de chaque adresse suffit : une photo envoyée depuis la fiche produit pèse jusqu’à 400 Ko.
      (SELECT jsonb_agg(left(value, 200)) FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(p.images) = 'array' THEN p.images ELSE '[]' END)) AS images
    FROM products p LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN brands b ON b.id = p.brand_id
    WHERE p.product_type = 'sale' AND p.status <> 'archived' ORDER BY b.name NULLS LAST, p.name, p.id`
  // Prévient avant le choix des fichiers si la migration 011 manque.
  await sql`SELECT 1 FROM product_images LIMIT 1`
  return {
    products: rows.map(row => ({
      id: row.id as string, name: presentProduct({ sku: row.sku, name: row.name, description: row.description }).name, sku: row.sku as string,
      brand: (row.brand ?? null) as string | null, category: (row.category ?? "Sans catégorie") as string,
      reference: splitSupplierReference(row.description).reference ?? null,
      codes: codesOf(row as never), photos: visible(row.images).length || visible([row.thumbnail]).length,
    })),
  }
}
export type PhotoProduct = Awaited<ReturnType<typeof listPhotoProducts>>["products"][number]

export type PhotoBatch = { ids: string[]; replace: boolean; origin: Origin; photos: { name: string; data: string }[] }

/** Enregistre et publie les photos d’un article. Des photos déjà présentes ne sont remplacées que sur demande. */
export const savePhotos = ({ photos, ...batch }: PhotoBatch) =>
  storePhotos({ ...batch, files: photos.map(({ name, data }) => ({ name, data: Buffer.from(data.slice(data.indexOf(",") + 1), "base64") })) })

/** name : nom du fichier envoyé, ou adresse de la photo chez la marque. Il est gardé avec chaque photo. */
export async function storePhotos({ ids, replace, origin, files }: Omit<PhotoBatch, "photos"> & { files: { name: string; data: Buffer }[] }) {
  const ready = await Promise.all(files.map(async ({ name, data }) => ({ name, photo: await preparePhoto(data) })))
  const refused = ready.filter(item => !item.photo).map(item => item.name)
  const kept = ready.flatMap(({ name, photo }) => (photo ? [{ name, photo }] : []))
  if (!kept.length) throw new HttpError(400, "Photo refusée : 200 pixels au moins, en JPG, PNG ou WebP.")

  let done = 0, skipped = 0
  for (const id of ids) {
    const [product] = await sql`SELECT images, thumbnail FROM products WHERE id = ${id}`
    if (!product) throw new HttpError(404, "Produit introuvable.")
    if (!replace && (visible(product.images).length || visible([product.thumbnail]).length)) { skipped++; continue }
    const rows = kept.map(({ name, photo }, position) => ({
      id: crypto.randomUUID(), position, data: photo.data.toString("base64"), small: photo.small.toString("base64"), width: photo.width, height: photo.height, name,
    }))
    const images = rows.map(row => address(row.id))
    // Une seule requête : l’article ne pointe jamais vers une photo absente. Les propositions d’Icecat en attente restent.
    await sql`
      WITH product AS (UPDATE products SET images = ${JSON.stringify(images)}::jsonb, thumbnail = ${images[0]}, updated_at = now() WHERE id = ${id} RETURNING id),
      old AS (DELETE FROM product_images WHERE product_id = ${id} AND (published OR source <> 'icecat'))
      INSERT INTO product_images (id, product_id, position, published, data, small, width, height, source, source_url)
      SELECT r.id, product.id, r.position, true, decode(r.data, 'base64'), decode(r.small, 'base64'), r.width, r.height, ${origin}, r.name
      FROM product, jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)
        AS r(id uuid, position smallint, data text, small text, width smallint, height smallint, name text)`
    done++
  }
  return { done, skipped, refused }
}
