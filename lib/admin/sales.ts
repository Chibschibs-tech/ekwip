import "server-only"
import type { z } from "zod"
import { PAYMENT_METHODS, type PaymentMethod } from "../commerce"
import { generateId, sql, type Row } from "../db"
import { HttpError } from "../http"
import { channelOf, type Origin } from "../origine"
import { forgetOrigin, originReport, originsOf } from "../origine-base"
import type * as schemas from "./schemas"

const address = (value: any) => (value && typeof value === "object" ? {
  fullName: value.fullName ?? "", company: value.company ?? "", phone: value.phone ?? "", address: value.address ?? "",
  city: value.city ?? "", postalCode: value.postalCode ?? "", ice: value.ice ?? "",
} : null)

/** Origine lisible, ou null si la demande date d’avant son enregistrement. */
const originLine = (o: Origin | undefined) => (o ? { channel: channelOf(o), campaign: o.campaign, term: o.term, referrer: o.referrer, page: o.page } : null)
export type AdminOrigin = ReturnType<typeof originLine>

const order = (o: Row, items: Row[], origin: Origin | undefined) => ({
  id: o.id, origin: originLine(origin), orderNumber: o.order_number, customerName: o.customer_name, customerEmail: o.customer_email,
  status: o.status, paymentStatus: o.payment_status,
  paymentMethod: PAYMENT_METHODS[o.billing_address?.paymentMethod as PaymentMethod]?.label ?? null,
  subtotal: Number(o.subtotal ?? 0), tax: Number(o.tax ?? 0), shipping: Number(o.shipping ?? 0),
  discount: Number(o.discount ?? 0), total: Number(o.total ?? 0),
  delivery: address(o.shipping_address), billing: address(o.billing_address), notes: o.notes,
  createdAt: o.created_at, deliveredAt: o.delivered_at,
  items: items.map(i => ({ id: i.id, productId: i.product_id, productName: i.product_name, sku: i.sku,
    quantity: Number(i.quantity), price: Number(i.price), total: Number(i.total) })),
})

async function withItems(orders: Row[]) {
  const ids = orders.map(o => o.id as string)
  const items = ids.length ? await sql`SELECT * FROM order_items WHERE order_id = ANY(${ids}) ORDER BY created_at ASC, id ASC` : []
  const origins = await originsOf(ids)
  return orders.map(o => order(o, items.filter(i => i.order_id === o.id), origins.get(o.id)))
}

export async function listOrders(limit = 500) {
  return withItems(await sql`SELECT * FROM orders ORDER BY created_at DESC LIMIT ${limit}`)
}
export type AdminOrder = Awaited<ReturnType<typeof listOrders>>[number]

export async function updateOrder(id: string, change: z.output<typeof schemas.orderUpdate>) {
  const rows = await sql`UPDATE orders SET
      status = COALESCE(${change.status ?? null}, status), payment_status = COALESCE(${change.paymentStatus ?? null}, payment_status),
      delivered_at = CASE WHEN ${change.status ?? null}::text = 'delivered' THEN now() ELSE delivered_at END, updated_at = now()
    WHERE id = ${id} RETURNING *`
  if (!rows.length) throw new HttpError(404, "Commande introuvable.")
  return (await withItems(rows))[0]
}
export async function deleteOrder(id: string) {
  if (!(await sql`DELETE FROM orders WHERE id = ${id} RETURNING id`).length) throw new HttpError(404, "Commande introuvable.")
  await forgetOrigin(id)
}

// --- Demandes : contact, Rento et devis partagent quote_requests ; le sujet est la première ligne du message.
export function parseRequestMessage(message: string | null) {
  const match = /^\[([^\]\n]{1,120})\]\n?([\s\S]*)$/.exec(message ?? "")
  return match ? { subject: match[1], message: match[2].trim() } : { subject: "Demande", message: (message ?? "").trim() }
}
const request = (r: Row, origin: Origin | undefined) => ({
  id: r.id, origin: originLine(origin), name: r.customer_name, email: r.customer_email, phone: r.customer_phone, company: r.customer_company,
  status: r.status, createdAt: r.created_at, ...parseRequestMessage(r.message),
  items: (Array.isArray(r.items) ? r.items : []).map((i: any) => ({
    productName: String(i.productName ?? ""), sku: i.sku ? String(i.sku) : "", quantity: Number(i.quantity ?? 0),
    unitPrice: typeof i.unitPrice === "number" ? i.unitPrice : null,
  })),
})
export async function listRequests(limit = 500) {
  const rows = await sql`SELECT * FROM quote_requests ORDER BY created_at DESC LIMIT ${limit}`
  const origins = await originsOf(rows.map(row => row.id))
  return rows.map(row => request(row, origins.get(row.id)))
}
export type AdminRequest = Awaited<ReturnType<typeof listRequests>>[number]
export async function updateRequest(id: string, status: string) {
  const [row] = await sql`UPDATE quote_requests SET status = ${status}, updated_at = now() WHERE id = ${id} RETURNING *`
  if (!row) throw new HttpError(404, "Demande introuvable.")
  return request(row, (await originsOf([id])).get(id))
}
export async function deleteRequest(id: string) {
  if (!(await sql`DELETE FROM quote_requests WHERE id = ${id} RETURNING id`).length) throw new HttpError(404, "Demande introuvable.")
  await forgetOrigin(id)
}

// --- Clients
const client = (c: Row) => ({
  id: c.id, companyName: c.company_name, contactName: c.contact_name ?? "", email: c.email, phone: c.phone ?? "",
  address: c.address ?? "", city: c.city ?? "", postalCode: c.postal_code ?? "", country: c.country ?? "", taxId: c.tax_id ?? "",
  status: c.status, notes: c.notes ?? "", createdAt: c.created_at,
})
export async function listClients() {
  return (await sql`SELECT * FROM clients ORDER BY created_at DESC LIMIT 2000`).map(client)
}
export async function saveClient(id: string | null, c: z.output<typeof schemas.client>) {
  const [row] = id
    ? await sql`UPDATE clients SET company_name = ${c.companyName}, contact_name = ${c.contactName}, email = ${c.email}, phone = ${c.phone},
        address = ${c.address}, city = ${c.city}, postal_code = ${c.postalCode}, country = ${c.country}, tax_id = ${c.taxId},
        status = ${c.status}, notes = ${c.notes}, updated_at = now() WHERE id = ${id} RETURNING *`
    : await sql`INSERT INTO clients (id, company_name, contact_name, email, phone, address, city, postal_code, country, tax_id, status, notes)
        VALUES (${generateId("client")}, ${c.companyName}, ${c.contactName}, ${c.email}, ${c.phone}, ${c.address}, ${c.city}, ${c.postalCode},
          ${c.country}, ${c.taxId}, ${c.status}, ${c.notes}) RETURNING *`
  if (!row) throw new HttpError(404, "Client introuvable.")
  return client(row)
}
export async function deleteClient(id: string) {
  if (!(await sql`DELETE FROM clients WHERE id = ${id} RETURNING id`).length) throw new HttpError(404, "Client introuvable.")
}

// --- Tableau de bord
export async function dashboard() {
  const [[sales], [requests], [products], days, best, origins] = await Promise.all([
    sql`SELECT
        count(*) FILTER (WHERE created_at >= date_trunc('month', now()))::int AS month_orders,
        count(*) FILTER (WHERE status = 'pending')::int AS pending_orders,
        COALESCE(sum(total) FILTER (WHERE status <> 'cancelled' AND created_at >= date_trunc('month', now())), 0) AS month_total,
        COALESCE(sum(total) FILTER (WHERE status <> 'cancelled' AND created_at >= date_trunc('month', now()) - interval '1 month'
          AND created_at < date_trunc('month', now())), 0) AS previous_total,
        COALESCE(sum(total) FILTER (WHERE payment_status = 'paid' AND created_at >= date_trunc('month', now())), 0) AS month_paid
      FROM orders`,
    sql`SELECT count(*) FILTER (WHERE status = 'pending')::int AS pending,
        count(*) FILTER (WHERE created_at >= date_trunc('month', now()))::int AS month FROM quote_requests`,
    sql`SELECT count(*) FILTER (WHERE status = 'active')::int AS active,
        count(*) FILTER (WHERE status = 'active' AND (images IS NULL OR images = '[]'::jsonb OR images->>0 LIKE '/placeholder%'))::int AS without_image
      FROM products`,
    sql`SELECT to_char(d, 'YYYY-MM-DD') AS day, count(o.id)::int AS orders, COALESCE(sum(o.total), 0) AS total
      FROM generate_series(date_trunc('day', now()) - interval '29 days', date_trunc('day', now()), interval '1 day') d
      LEFT JOIN orders o ON o.created_at >= d AND o.created_at < d + interval '1 day' AND o.status <> 'cancelled'
      GROUP BY d ORDER BY d`,
    sql`SELECT i.product_name AS name, sum(i.quantity)::int AS quantity, sum(i.total) AS total
      FROM order_items i JOIN orders o ON o.id = i.order_id
      WHERE o.status <> 'cancelled' AND o.created_at >= now() - interval '90 days'
      GROUP BY i.product_name ORDER BY sum(i.total) DESC LIMIT 5`,
    originReport(),
  ])
  return {
    origins,
    orders: { month: sales.month_orders, pending: sales.pending_orders },
    sales: { month: Number(sales.month_total), previous: Number(sales.previous_total), paid: Number(sales.month_paid) },
    requests: { month: requests.month, pending: requests.pending },
    products: { active: products.active, withoutImage: products.without_image },
    days: days.map(d => ({ day: d.day as string, orders: d.orders as number, total: Number(d.total) })),
    best: best.map(b => ({ name: b.name as string, quantity: b.quantity as number, total: Number(b.total) })),
  }
}
export type Dashboard = Awaited<ReturnType<typeof dashboard>>
