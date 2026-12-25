import { NextResponse } from "next/server"
import { createHash, randomUUID } from "node:crypto"
import { contact, quote, type Demande } from "./demandes"
import { notify } from "./mail"

// The request ID is stable for browser retries. Distinct payloads cannot reuse the same ID.
function reference(d: Demande) {
  const hash = createHash("sha256").update(d.token || randomUUID()).update(JSON.stringify(d)).digest("hex")
  return "EK-" + hash.slice(0, 20).toUpperCase()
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
  if (rows.length) return "saved"
  const prior = await sql`SELECT id FROM quote_requests WHERE id = ${id}`
  return prior.length ? "duplicate" : "limited"
}

export async function submit(kind: "contact" | "quote", body: unknown, persist = save, deliver = notify) {
  const result = (kind === "contact" ? contact : quote).safeParse(body)
  if (!result.success) {
    const email = result.error.issues.some(issue => issue.path[0] === "email")
    return { status: 400, body: { error: email ? "Vérifiez votre adresse e-mail." :
      "Vérifiez les champs obligatoires et la longueur de votre message." } }
  }
  const d = result.data
  const id = reference(d)
  let saved
  try {
    saved = await persist(d, id)
  } catch {
    console.warn("Ekwip: stockage indisponible", id)
    return { status: 503, body: { error: "Enregistrement impossible. Réessayez ou écrivez-nous directement." } }
  }
  if (saved === "limited") return { status: 429, body: { error: "Veuillez patienter dix minutes avant de réessayer." } }
  const mail = saved === "duplicate" ? "already-recorded" : await deliver(d, id)
  return { status: saved === "duplicate" ? 200 : 201, body: { success: true, id, mail } }
}

// Next may use an internal listen address for request.url behind a proxy.
export function sameSite(request: Request) {
  const origin = request.headers.get("origin")
  if (!origin) return request.headers.get("sec-fetch-site") !== "cross-site"
  try {
    const source = new URL(origin)
    const host = request.headers.get("host") || new URL(request.url).host
    return source.host === host && (source.protocol === "https:" ||
      (source.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(source.hostname)))
  } catch { return false }
}

/** Lit un corps public en refusant tout envoi anormalement volumineux pendant la lecture. */
export async function readBody(request: Request, maxBytes = 64 * 1024): Promise<string> {
  const reader = request.body?.getReader()
  if (!reader) return ""
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return Buffer.concat(chunks).toString("utf8")
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel()
      throw new Error("too large")
    }
    chunks.push(value)
  }
}

export async function handleSubmission(request: Request, kind: "contact" | "quote") {
  if (!sameSite(request)) {
    return NextResponse.json({ error: "Origine non autorisée." }, { status: 403 })
  }
  const type = request.headers.get("content-type")?.split(";")[0]
  let body
  try {
    if (type === "application/json") body = JSON.parse(await readBody(request))
    else if (type === "application/x-www-form-urlencoded" && kind === "contact") {
      body = Object.fromEntries(new URLSearchParams(await readBody(request)))
    } else return NextResponse.json({ error: "Format non accepté." }, { status: 415 })
  } catch {
    return NextResponse.json({ error: "Requête illisible." }, { status: 400 })
  }
  const result = await submit(kind, body)
  if (type !== "application/json") {
    const summary = "error" in result.body ? result.body.error :
      "Demande enregistrée. Référence : " + result.body.id + (result.body.mail === "accepted" ? "" : ". Confirmation par e-mail non garantie.")
    return new Response(summary + "\nContact : sales@ekwip.ma · +212 6 60 70 36 22", {
      status: result.status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    })
  }
  return NextResponse.json(result.body, { status: result.status })
}
