import "server-only"
import { sql } from "./db"

type Item = { productId: string | number; quantity: number }
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "")
const cents = (value: number) => Math.round(value * 100)

function place(value: unknown) {
  const a = (typeof value === "object" && value ? value : {}) as Record<string, unknown>
  return {
    fullName: text(a.fullName, 120), phone: text(a.phone, 50), address: text(a.address, 300),
    city: text(a.city, 100), postalCode: text(a.postalCode, 20), country: text(a.country, 60) || "Maroc",
  }
}

/** Recalcule une commande publique depuis la base. Les montants du navigateur servent seulement à repérer un écart. */
export async function priceShopOrder(requested: Item[], body: Record<string, unknown>) {
  const quantities = new Map<string, number>()
  for (const { productId, quantity } of requested) {
    quantities.set(String(productId), (quantities.get(String(productId)) ?? 0) + quantity)
  }
  const ids = [...quantities.keys()]
  const products = await sql`SELECT id, name, sku, price FROM products
    WHERE id = ANY(${ids}) AND status = 'active' AND product_type = 'sale'`
  if (products.length !== ids.length || products.some((p: any) => !(Number(p.price) > 0))) {
    return { error: "Un article n’est plus disponible. Retirez-le du panier, puis réessayez." }
  }
  const items = products.map((p: any) => {
    const quantity = quantities.get(String(p.id))!
    return { productId: String(p.id), productName: String(p.name), sku: String(p.sku ?? ""), quantity,
      price: Number(p.price), total: cents(Number(p.price)) * quantity / 100 }
  })
  const subtotal = items.reduce((sum: number, i: { total: number }) => sum + cents(i.total), 0)
  const tax = Math.round(subtotal * 0.2)
  const shipping = subtotal > 100_000 ? 0 : 5_000
  const total = subtotal + tax + shipping
  if (!(Math.abs(cents(Number(body.total)) - total) <= 1)) {
    return { error: "Un prix a changé depuis l’ajout au panier. Retirez l’article, ajoutez-le de nouveau, puis validez." }
  }
  return {
    order: {
      status: "pending", orderType: "sale", paymentStatus: "pending", items,
      subtotal: subtotal / 100, taxAmount: tax / 100, shippingAmount: shipping / 100, discountAmount: 0, total: total / 100,
      shippingAddress: place(body.shippingAddress), billingAddress: place(body.billingAddress ?? body.shippingAddress),
    } as Record<string, any> & { items: typeof items },
  }
}
