import { after } from "next/server"
import { z } from "zod"
import { createLinkToken, LINK_MINUTES } from "@/lib/auth/client"
import { secret } from "@/lib/auth/token"
import { address } from "@/lib/demandes"
import { errorResponse, failure, json, readJson } from "@/lib/http"
import { accessMessage, send } from "@/lib/mail"
import { sameSite } from "@/lib/origin"
import { isKnown } from "@/lib/portal"
import { allow, clientIp } from "@/lib/rate-limit"
import { site } from "@/lib/site"

/** Envoie un lien de connexion. La réponse est la même que l’adresse soit connue ou non. */
export async function POST(request: Request) {
  try {
    if (!sameSite(request)) return failure("Origine non autorisée.", 403)
    if (!secret() || !process.env.RESEND_API_KEY?.trim()) return failure("L’espace client n’est pas disponible pour le moment. Contactez-nous directement.", 503)
    const { email } = await readJson(request, z.object({ email: address }), 2048)
    const permitted = await allow("lien-ip", clientIp(request), { limit: 10, seconds: 900 }) && await allow("lien-adresse", email, { limit: 3, seconds: 900 })
    if (!permitted) return failure("Trop de demandes. Réessayez dans quinze minutes.", 429)

    after(async () => {
      try {
        if (!await isKnown(email)) return
        // L’adresse du site vient de la configuration, jamais de l’en-tête Host envoyé par le visiteur.
        const link = `${site.origin}/portail-client/acces?jeton=${createLinkToken(email)}`
        const { data, error } = await send(accessMessage(email, link, LINK_MINUTES), "acces/" + crypto.randomUUID())
        if (!data?.id || error) console.warn("Ekwip: lien client non envoyé", error?.statusCode ?? "")
      } catch { console.warn("Ekwip: lien client non envoyé") }
    })
    return json({ success: true })
  } catch (error) {
    return errorResponse(error)
  }
}
