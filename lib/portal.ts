import "server-only"
import { sql } from "./db"
import { parseRequestMessage } from "./admin/sales"

// Libellés destinés au client : ils ne reprennent pas le suivi commercial interne.
const ORDER_STATE: Record<string, string> = {
  pending: "En attente de confirmation", processing: "Confirmée", shipped: "Expédiée", delivered: "Livrée", cancelled: "Annulée",
}
const REQUEST_STATE: Record<string, string> = {
  pending: "Reçue", contacted: "En cours d’étude", quoted: "Devis envoyé", accepted: "Acceptée", rejected: "Clôturée",
}

export async function isKnown(email: string): Promise<boolean> {
  const [row] = await sql<{ known: boolean }>`SELECT
    EXISTS (SELECT 1 FROM orders WHERE lower(customer_email) = ${email})
    OR EXISTS (SELECT 1 FROM quote_requests WHERE lower(customer_email) = ${email})
    OR EXISTS (SELECT 1 FROM clients WHERE lower(email) = ${email} AND status = 'active') AS known`
  return row.known
}

/** Toutes les lectures sont limitées à l’adresse de la session. */
export async function clientHistory(email: string) {
  const [orders, items, requests] = await Promise.all([
    sql`SELECT id, order_number, status, total, created_at FROM orders WHERE lower(customer_email) = ${email} ORDER BY created_at DESC LIMIT 100`,
    sql`SELECT i.order_id, i.product_id, i.product_name, i.sku, i.quantity, i.price, i.total FROM order_items i
      JOIN orders o ON o.id = i.order_id WHERE lower(o.customer_email) = ${email} ORDER BY i.created_at ASC, i.id ASC`,
    sql`SELECT id, status, message, items, created_at FROM quote_requests WHERE lower(customer_email) = ${email} ORDER BY created_at DESC LIMIT 100`,
  ])
  return {
    orders: orders.map(order => ({
      number: order.order_number as string, state: ORDER_STATE[order.status] ?? "En cours", closed: ["delivered", "cancelled"].includes(order.status),
      total: Number(order.total), createdAt: new Date(order.created_at).toISOString(),
      items: items.filter(item => item.order_id === order.id).map(item => ({
        productId: item.product_id as string | null, name: item.product_name as string, sku: item.sku as string,
        quantity: Number(item.quantity), price: Number(item.price), total: Number(item.total),
      })),
    })),
    requests: requests.map(request => ({
      id: request.id as string, state: REQUEST_STATE[request.status] ?? "En cours", createdAt: new Date(request.created_at).toISOString(),
      ...parseRequestMessage(request.message),
      items: (Array.isArray(request.items) ? request.items : []).map((item: any) => ({ name: String(item.productName ?? ""), quantity: Number(item.quantity ?? 0) })),
    })),
  }
}
