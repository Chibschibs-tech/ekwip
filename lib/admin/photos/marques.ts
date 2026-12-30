import "server-only"
import found from "../../../data/photos-marques.json"
import { publicImage } from "../../catalogue/store"
import { presentProduct } from "../../catalogue/names"
import { splitSupplierReference } from "../../catalogue/text"
import { sql } from "../../db"
import { storePhotos } from "./index"

/**
 * Photos relevées sur le site de chaque marque, à la page de la référence exacte.
 * data/photos-marques.json garde, pour chaque article, la page et l’adresse des photos. Rien n’est publié sans accord.
 */
export type Found = { source: string; page: string; skus: string[]; photos: string[] }
export const FOUND = found as Found[]

/** Seuls ces serveurs de marques sont appelés. Une nouvelle marque s’ajoute ici. */
const HOSTS = new Set(["www.eaton.com", "dynamicmedia.eaton.com", "static.tp-link.com", "psrefstuff.lenovo.com", "i8.amplience.net", "resource.logitech.com", "images.samsung.com",
  "hp.widen.net", "ssl-product-images.www8-hp.com", "cdn.media.amplience.net", "i.dell.com", "dlcdnwebimgs.asus.com",
  "static.mercusys.com", "resource.logitechg.com", "cdn.shopify.com", "assets2.jabra.com", "www.toshiba-storage.com", "www-oss.lexar.com", "www.silicon-power.com",
  "images.teamgroupinc.com", "www.verbatim-europe.com", "cdn.sanity.io", "www.lg.com", "storage-asset.msi.com", "content.kaspersky-labs.com", "ekit.huawei.com",
  "i1.adis.ws", "p1-ofp.static.pub", "p2-ofp.static.pub", "p3-ofp.static.pub", "p4-ofp.static.pub",
  "www.hp.com", "d1fyvoqprbjuee.cloudfront.net", "download.lenovo.com", "global.jbl.com", "download.se.com", "i01.appmifile.com"])
export function officialAddress(value: string, base?: URL): URL | null {
  try {
    const url = new URL(value, base)
    return url.protocol === "https:" && !url.port && !url.username && !url.password && HOSTS.has(url.hostname) ? url : null
  } catch { return null }
}

const MAX_BYTES = 15 * 1024 * 1024
type Fetch = (url: URL, options: RequestInit) => Promise<Response>

export async function readPhotoAt(address: string, get: Fetch = fetch): Promise<Buffer | null> {
  let url = officialAddress(address)
  for (let hop = 0; url && hop < 3; hop++) {
    const response: Response = await get(url, { headers: { Accept: "image/jpeg,image/png,image/webp" }, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(15_000) })
    if (response.status >= 300 && response.status < 400) {
      await response.body?.cancel()
      url = officialAddress(response.headers.get("location") ?? "", url)
      continue
    }
    if (!response.ok || Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) { await response.body?.cancel(); return null }
    const chunks: Uint8Array[] = []
    const reader = response.body?.getReader()
    for (let size = 0; reader;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BYTES) { await reader.cancel(); return null }
      chunks.push(value)
    }
    return Buffer.concat(chunks)
  }
  return null
}

const count = (images: unknown, thumbnail: unknown) =>
  [...(Array.isArray(images) ? images : []), thumbnail].filter(image => publicImage(typeof image === "string" ? image.slice(0, 500) : null, "ok") !== null).length

export async function listBrandPhotos() {
  const rows = await sql`
    SELECT p.sku, p.name, p.description, left(p.thumbnail, 200) AS thumbnail,
      (SELECT jsonb_agg(left(value, 200)) FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(p.images) = 'array' THEN p.images ELSE '[]' END)) AS images
    FROM products p WHERE p.product_type = 'sale' AND p.status <> 'archived' AND p.sku = ANY(${FOUND.flatMap(item => item.skus)})`
  const bySku = new Map(rows.map(row => [row.sku as string, row]))
  return {
    items: FOUND.flatMap(({ source, page, skus, photos }) => skus.flatMap(sku => {
      const row = bySku.get(sku)
      return row ? [{
        sku, source, page, photos, name: presentProduct({ sku, name: row.name, description: row.description }).name,
        reference: splitSupplierReference(row.description).reference ?? sku, existing: count(row.images, row.thumbnail),
      }] : []
    })),
  }
}
export type BrandPhoto = Awaited<ReturnType<typeof listBrandPhotos>>["items"][number]

/** Télécharge chez la marque puis publie. Une photo injoignable n’empêche pas les suivantes. */
export async function publishBrandPhotos(skus: string[], replace: boolean, get?: Fetch) {
  let done = 0, skipped = 0
  const refused: string[] = []
  for (const sku of new Set(skus)) {
    const item = FOUND.find(entry => entry.skus.includes(sku))
    const [product] = item ? await sql`SELECT id FROM products WHERE sku = ${sku}` : []
    if (!item || !product) { refused.push(sku); continue }
    const files = (await Promise.all(item.photos.slice(0, 4).map(async address => ({ name: address, data: await readPhotoAt(address, get).catch(() => null) }))))
      .flatMap(({ name, data }) => (data ? [{ name, data }] : []))
    try {
      const result = files.length ? await storePhotos({ ids: [product.id], replace, origin: "marque", files }) : null
      if (!result) refused.push(sku)
      else { done += result.done; skipped += result.skipped }
    } catch { refused.push(sku) }
  }
  return { done, skipped, refused }
}
