import "server-only"
import { NextResponse } from "next/server"
import type { z } from "zod"
import { ADMIN_COOKIE, readAdminSession, type AdminSession } from "./auth/admin"
import { FOREIGN_KEY_VIOLATION, pgCode, UNDEFINED_TABLE, UNIQUE_VIOLATION, VALUE_TOO_LONG } from "./db"
import { sameSite } from "./origin"

export const noStore = { "Cache-Control": "no-store" }
export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore })
export const failure = (error: string, status: number) => json({ error }, status)

export class HttpError extends Error {
  constructor(readonly status: number, message: string) { super(message) }
}

const MEGABYTE = 1024 * 1024
const FIELD_NAMES: Record<string, string> = {
  name: "nom", email: "adresse e-mail", phone: "téléphone", company: "entreprise", ice: "ICE", delivery: "livraison", billing: "facturation",
  payment: "règlement", accepted: "conditions de commande", items: "articles", companyName: "entreprise", sku: "référence", price: "prix",
  compareAtPrice: "prix barré", costPrice: "prix d’achat", image: "image", images: "photos", logo: "logo", link: "lien", website: "site du fabricant",
  title: "titre", stockQuantity: "stock", values: "choix", rentalDurations: "durées de location",
}

/** Lit et valide un corps JSON. La taille est contrôlée pendant la lecture, pas seulement annoncée. */
export async function readJson<S extends z.ZodType>(request: Request, schema: S, maxBytes = 64 * 1024): Promise<z.output<S>> {
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    throw new HttpError(415, "Format non accepté.")
  }
  const text = await readText(request, maxBytes)
  let body: unknown
  try { body = JSON.parse(text) } catch { throw new HttpError(400, "Requête illisible.") }
  const result = schema.safeParse(body)
  if (!result.success) {
    const issue = result.error.issues[0]
    const key = String(issue?.path[0] ?? "")
    const field = FIELD_NAMES[key] ?? key
    throw new HttpError(400, field ? `Champ « ${field} » : valeur manquante ou non valide.` : "Requête non valide.")
  }
  return result.data
}

export async function readText(request: Request, maxBytes: number): Promise<string> {
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes) throw new HttpError(413, "Requête trop volumineuse.")
  const reader = request.body?.getReader()
  if (!reader) return ""
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > maxBytes) {
      await reader.cancel()
      throw new HttpError(413, "Requête trop volumineuse.")
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks).toString("utf8")
}
export const IMAGE_BODY = 4 * MEGABYTE // limite d’une fonction Vercel : 4,5 Mo

/** Traduit une erreur en réponse sans exposer de détail technique au visiteur. */
export function errorResponse(error: unknown): NextResponse {
  if (error instanceof HttpError) return failure(error.message, error.status)
  switch (pgCode(error)) {
    case UNIQUE_VIOLATION: return failure("Cette référence, ce nom d’URL ou cette adresse existe déjà.", 409)
    case FOREIGN_KEY_VIOLATION: return failure("Cet élément est lié à une donnée absente ou encore utilisée.", 409)
    case VALUE_TOO_LONG: return failure("Une valeur est trop longue pour la base. Pour les images, appliquez la migration 008.", 400)
  }
  console.error("Ekwip: erreur serveur", error)
  return failure("Le service est momentanément indisponible.", 500)
}

type Context<P> = { params: Promise<P> }
type AdminHandler<P> = (request: Request, context: { params: P; session: AdminSession }) => Promise<Response>

function cookie(request: Request, name: string) {
  for (const part of request.headers.get("cookie")?.split(";") ?? []) {
    const [key, ...value] = part.trim().split("=")
    if (key === name) return value.join("=")
  }
}

/**
 * Enveloppe obligatoire de toutes les routes de /api/admin : session valide,
 * même origine pour les écritures, erreurs neutres, aucune mise en cache.
 */
export function adminRoute<P = Record<string, never>>(handler: AdminHandler<P>) {
  const guarded = async (request: Request, context: Context<P>): Promise<Response> => {
    try {
      const session = await readAdminSession(cookie(request, ADMIN_COOKIE))
      if (!session) return failure("Connexion requise.", 401)
      if (request.method !== "GET" && !sameSite(request)) return failure("Origine non autorisée.", 403)
      const response = await handler(request, { params: await context.params, session })
      response.headers.set("Cache-Control", "no-store")
      return response
    } catch (error) {
      if (pgCode(error) === UNDEFINED_TABLE) return failure("Cette fonction attend une migration de la base. Appliquez les derniers scripts du dossier « scripts ».", 503)
      return errorResponse(error)
    }
  }
  return Object.assign(guarded, { protected: true as const })
}
