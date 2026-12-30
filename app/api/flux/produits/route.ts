import { isSigned, receive } from "@/lib/admin/suivi-prix/push"
import { failure, json } from "@/lib/http"

const MAX = 1024 * 1024
const TOPICS = new Set(["product.created", "product.updated", "product.restored", "product.deleted"])

/** Reçoit les modifications de produits d’un fournisseur. Sans signature valable, rien n’est lu. Aucun prix de la boutique n’est modifié ici. */
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX) return failure("Contenu trop volumineux.", 413)
  const body = await request.text()
  if (body.length > MAX) return failure("Contenu trop volumineux.", 413)
  // WooCommerce vérifie l’adresse avec ce message, sans signature, à l’enregistrement.
  if (/^webhook_id=\d+$/.test(body)) return json({ ok: true })
  if (!isSigned(body, request.headers.get("x-wc-webhook-signature"))) return failure("Signature refusée.", 401)
  const topic = request.headers.get("x-wc-webhook-topic") ?? ""
  if (!TOPICS.has(topic)) return json({ ok: true })
  try {
    return await receive(topic, body) ? json({ ok: true }) : failure("Contenu illisible.", 400)
  } catch (error) {
    console.error("Ekwip: flux produits", error)
    return failure("Enregistrement impossible.", 500)
  }
}
