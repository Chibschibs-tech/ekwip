import "server-only"
import { priceCart } from "./cart"
import { PAYMENT_METHODS, formatPrice, type PricedCart } from "./commerce"
import type { Checkout, Demande } from "./demandes"
import { pgCode, sql, generateId, UNIQUE_VIOLATION } from "./db"
import { saveOrigin } from "./origine-base"
import { reference } from "./submissions"

export type PlacedOrder = { state: "saved" | "duplicate"; id: string; number: string; demande: Demande; cart: PricedCart }
export type RefusedOrder = { state: "limited" } | { state: "changed" | "unavailable"; cart: PricedCart }

const sameAmount = (a: number, b: number) => Math.abs(a - b) < 0.005

/**
 * Enregistre une commande de la boutique. Les montants viennent uniquement de la base ;
 * si le total affiché au client n’est plus le bon, rien n’est enregistré et il voit le nouveau panier.
 */
export async function placeOrder(d: Checkout): Promise<PlacedOrder | RefusedOrder> {
  const { expectedTotal, origine, ...content } = d
  const id = reference("order-", d.token, content)

  const cart = await priceCart(d.items)
  const [prior] = await sql<{ order_number: string }>`SELECT order_number FROM orders WHERE id = ${id}`
  if (prior) return { state: "duplicate", id, number: prior.order_number, cart, demande: toDemande(d, cart) }

  if (cart.missing.length || cart.lines.some(line => !line.orderable)) return { state: "unavailable", cart }
  if (!sameAmount(cart.totals.total, expectedTotal)) return { state: "changed", cart }

  const [recent] = await sql<{ count: string }>`SELECT count(*) AS count FROM orders
    WHERE customer_email = ${d.email} AND created_at > now() - interval '10 minutes'`
  if (Number(recent.count) >= 4) return { state: "limited" }

  const recipient = { fullName: d.name, company: d.company, phone: d.phone, country: "Maroc" }
  const delivery = { ...recipient, ...d.delivery }
  // Le mode de règlement et l’ICE accompagnent l’adresse de facturation : la table n’a pas de colonne pour eux.
  const billing = { ...recipient, ...(d.billing ?? d.delivery), ice: d.ice, paymentMethod: d.payment }
  const lines = cart.lines.map(line => ({
    id: generateId("item"), product_id: line.id, product_name: line.name.slice(0, 255), sku: line.sku,
    quantity: line.quantity, price: line.price, total: line.total,
  }))
  const { subtotal, vat, shipping, total } = cart.totals
  const prefix = `ORD-${new Date().getFullYear()}-`

  // Commande et articles dans une seule instruction : l’une n’existe jamais sans les autres.
  // Deux commandes simultanées peuvent viser le même numéro ; la contrainte d’unicité tranche et on recommence.
  for (let attempt = 1; ; attempt++) {
    try {
      const [row] = await sql<{ order_number: string }>`
        WITH placed AS (
          INSERT INTO orders (id, order_number, customer_name, customer_email, status, payment_status,
            subtotal, tax, shipping, discount, total, shipping_address, billing_address, notes)
          SELECT ${id}::varchar, ${prefix}::text || lpad((COALESCE(max(substring(order_number FROM '^ORD-[0-9]{4}-([0-9]{1,8})$')::int), 0) + 1)::text, 4, '0'),
            ${d.name}::varchar, ${d.email}::varchar, 'pending', 'pending',
            ${subtotal}::numeric, ${vat}::numeric, ${shipping}::numeric, 0, ${total}::numeric,
            ${JSON.stringify(delivery)}::jsonb, ${JSON.stringify(billing)}::jsonb, ${d.notes || null}::text
          FROM orders
          ON CONFLICT (id) DO NOTHING
          RETURNING id, order_number
        ), lines AS (
          INSERT INTO order_items (id, order_id, product_id, product_name, sku, quantity, price, total)
          SELECT i.id, placed.id, i.product_id, i.product_name, i.sku, i.quantity, i.price, i.total
          FROM placed, jsonb_to_recordset(${JSON.stringify(lines)}::jsonb)
            AS i(id varchar, product_id varchar, product_name varchar, sku varchar, quantity int, price numeric, total numeric)
          RETURNING 1
        )
        SELECT order_number FROM placed`
      if (row) {
        await saveOrigin(id, origine)
        return { state: "saved", id, number: row.order_number, cart, demande: toDemande(d, cart) }
      }
      const [existing] = await sql<{ order_number: string }>`SELECT order_number FROM orders WHERE id = ${id}`
      return { state: "duplicate", id, number: existing.order_number, cart, demande: toDemande(d, cart) }
    } catch (error) {
      if (pgCode(error) !== UNIQUE_VIOLATION || attempt >= 5) throw error
    }
  }
}

function toDemande(d: Checkout, cart: PricedCart): Demande {
  const address = (place: { address: string; city: string; postalCode: string }) =>
    [place.address, [place.postalCode, place.city].filter(Boolean).join(" ")].join(", ")
  return {
    name: d.name, email: d.email, company: d.company, phone: d.phone, title: "Commande boutique", topic: "commande", origine: d.origine,
    items: cart.lines.map(line => ({
      productId: line.id, productName: line.name, sku: line.sku, quantity: line.quantity, unitPrice: line.price,
    })),
    total: cart.totals.total,
    message: [
      `Total TTC : ${formatPrice(cart.totals.total)} (HT ${formatPrice(cart.totals.subtotal)}, livraison ${formatPrice(cart.totals.shipping)})`,
      "Règlement : " + PAYMENT_METHODS[d.payment].label,
      "Livraison : " + address(d.delivery),
      d.billing && "Facturation : " + address(d.billing),
      d.ice && "ICE : " + d.ice,
      d.notes && "Note du client : " + d.notes,
    ].filter(Boolean).join("\n"),
  }
}
