import "server-only"
import { sql } from "./db"
import { publicImage } from "./catalogue/store"
import { rentoFamily } from "./catalogue/rento"
import { presentProduct } from "./catalogue/names"
import { computeTotals, lineTotal, type CartLine, type PricedCart } from "./commerce"

export type CartItem = { id: string; quantity: number }

/** Prix, noms et disponibilité relus en base. Rien de ce qu’envoie le navigateur n’est repris, sauf les quantités. */
export async function priceCart(items: CartItem[]): Promise<PricedCart> {
  const quantities = new Map<string, number>()
  for (const { id, quantity } of items) quantities.set(id, Math.min(999, (quantities.get(id) ?? 0) + quantity))
  const ids = [...quantities.keys()]
  const rows = ids.length ? await sql`
    SELECT p.id, p.slug, p.name, p.sku, p.description, p.price, p.stock_quantity, p.updated_at, c.name AS category,
      left(COALESCE(p.images->>0, p.thumbnail), 500) AS image, left(p.thumbnail, 500) AS thumbnail
    FROM products p LEFT JOIN categories c ON c.id = p.category_id
    WHERE p.id = ANY(${ids}) AND p.status = 'active' AND p.product_type = 'sale' AND p.price > 0` : []
  const found = new Map(rows.map(row => [row.id as string, row]))

  const lines: CartLine[] = []
  for (const [id, quantity] of quantities) {
    const row = found.get(id)
    if (!row) continue
    const price = Number(row.price)
    const media = `/media/produit/${encodeURIComponent(id)}/0?v=${new Date(row.updated_at).getTime().toString(36)}`
    lines.push({
      id, slug: row.slug, sku: row.sku, name: presentProduct({ sku: row.sku, name: row.name, description: row.description }).name,
      image: publicImage(row.image, media) ?? publicImage(row.thumbnail, media), category: row.category ?? null,
      quantity, price, total: lineTotal(price, quantity), orderable: Number(row.stock_quantity) > 0,
      rentable: rentoFamily({ name: row.name, category: row.category ?? null, price }) !== null,
    })
  }
  return { lines, missing: ids.filter(id => !found.has(id)), totals: computeTotals(lines.filter(line => line.orderable)) }
}
