import { NextResponse } from "next/server"
import { createHash, randomUUID } from "node:crypto"
import { contact, quote, type Article, type Demande } from "./demandes"
import { HttpError, readText } from "./http"
import { notify } from "./mail"
import { sameSite } from "./origin"
import { saveOrigin } from "./origine-base"
import { allow, clientIp } from "./rate-limit"

// L’identifiant reste le même si le navigateur réessaie. Deux contenus différents ne peuvent pas le partager.
export function reference(prefix: string, token: string | undefined, content: unknown) {
  const hash = createHash("sha256").update(token || randomUUID()).update(JSON.stringify(content)).digest("hex")
  return prefix + hash.slice(0, 12).toUpperCase()
}

async function save(d: Demande, id: string) {
  const { sql } = await import("./db")
  const message = "[" + d.title + "]\n" + d.message
  const rows = await sql`
    INSERT INTO quote_requests
      (id, customer_name, customer_email, customer_company, customer_phone, items, message, status)
    SELECT ${id}, ${d.name}, ${d.email}, ${d.company || null}, ${d.phone || null},
      ${JSON.stringify(d.items)}::jsonb, ${message}, 'pending'
    WHERE (SELECT count(*) FROM quote_requests WHERE customer_email = ${d.email}
      AND created_at > now() - interval '10 minutes') < 4
    ON CONFLICT (id) DO NOTHING RETURNING id`
  if (rows.length) {
    await saveOrigin(id, d.origine)
    return "saved"
  }
  const prior = await sql`SELECT id FROM quote_requests WHERE id = ${id}`
  return prior.length ? "duplicate" : "limited"
}

/** Remplace les libellés et les prix du navigateur par ceux du catalogue. */
async function fromCatalogue(items: Article[]): Promise<Article[]> {
  const { priceCart } = await import("./cart")
  const { lines } = await priceCart(items.map(item => ({ id: String(item.productId), quantity: item.quantity })))
  const known = new Map(lines.map(line => [line.id, line]))
  return items.map(({ productId, productName, sku, quantity }) => {
    const line = known.get(String(productId))
    return line ? { productId: line.id, productName: line.name, sku: line.sku, quantity, unitPrice: line.price }
      : { productId, productName: productName + " (hors catalogue)", sku, quantity }
  })
}

export async function submit(kind: "contact" | "quote", body: unknown, persist = save, deliver = notify, price = fromCatalogue) {
  const result = (kind === "contact" ? contact : quote).safeParse(body)
  if (!result.success) {
    const email = result.error.issues.some(issue => issue.path[0] === "email")
    return { status: 400, body: { error: email ? "Vérifiez votre adresse e-mail." :
      "Vérifiez les champs obligatoires et la longueur de votre message." } }
  }
  const { origine: _, ...content } = result.data
  const id = reference("EK-", result.data.token, content)
  let d: Demande = result.data
  let saved
  try {
    if (d.items.length) {
      const items = await price(d.items)
      d = { ...d, items, total: items.reduce((sum, item) => sum + (item.unitPrice ?? 0) * item.quantity, 0) }
    }
    saved = await persist(d, id)
  } catch {
    console.warn("Ekwip: stockage indisponible", id)
    return { status: 503, body: { error: "Enregistrement impossible. Réessayez ou écrivez-nous directement." } }
  }
  if (saved === "limited") return { status: 429, body: { error: "Veuillez patienter dix minutes avant de réessayer." } }
  const mail = saved === "duplicate" ? "already-recorded" : await deliver(d, id)
  return { status: saved === "duplicate" ? 200 : 201, body: { success: true, id, mail } }
}

export async function handleSubmission(request: Request, kind: "contact" | "quote") {
  if (!sameSite(request)) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 })
  }
  const type = request.headers.get("content-type")?.split(";")[0]
  const asPage = type === "application/x-www-form-urlencoded" && kind === "contact"
  if (type !== "application/json" && !asPage) {
    return NextResponse.json({ error: "Format non accepté." }, { status: 415 })
  }
  let result: Awaited<ReturnType<typeof submit>>
  try {
    const text = await readText(request, 64 * 1024)
    const body = asPage ? Object.fromEntries(new URLSearchParams(text)) : JSON.parse(text)
    result = await allow("demande", clientIp(request), { limit: 12, seconds: 600 })
      ? await submit(kind, body)
      : { status: 429, body: { error: "Veuillez patienter dix minutes avant de réessayer." } }
  } catch (error) {
    const [status, message] = error instanceof HttpError ? [error.status, error.message] : [400, "Requête illisible."]
    result = { status, body: { error: message } }
  }
  if (asPage) {
    const summary = "error" in result.body ? result.body.error :
      "Demande enregistrée. Référence : " + result.body.id + (result.body.mail === "accepted" ? "" : ". Confirmation par e-mail non garantie.")
    return new Response(summary + "\nContact : sales@ekwip.ma · +212 6 60 70 36 22", {
      status: result.status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    })
  }
  return NextResponse.json(result.body, { status: result.status, headers: { "Cache-Control": "no-store" } })
}
