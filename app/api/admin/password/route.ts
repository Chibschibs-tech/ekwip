import { after } from "next/server"
import { z } from "zod"
import { adminConfigured, createResetToken, isAdminEmail, PASSWORD_MIN, RESET_MINUTES, resetAdminPassword } from "@/lib/auth/admin"
import { errorResponse, failure, json, readJson } from "@/lib/http"
import { passwordChangedMessage, resetMessage, send, type Mail } from "@/lib/mail"
import { sameSite } from "@/lib/origin"
import { allow, clientIp, forget } from "@/lib/rate-limit"
import { site } from "@/lib/site"

async function deliver(message: Mail, kind: string) {
  const { data, error } = await send(message, kind + "/" + crypto.randomUUID())
  if (!data?.id || error) console.warn("Ekwip:", kind, "non envoyé", error?.statusCode ?? "")
}

/** Demande un lien. La réponse est la même que l’adresse soit celle du compte ou non. */
export async function POST(request: Request) {
  try {
    if (!sameSite(request)) return failure("Origine non autorisée.", 403)
    if (!adminConfigured() || !process.env.DATABASE_URL || !process.env.RESEND_API_KEY?.trim()) {
      return failure("L’envoi du lien n’est pas disponible pour le moment.", 503)
    }
    const { email } = await readJson(request, z.object({ email: z.string().trim().toLowerCase().max(254).pipe(z.email()) }), 2048)
    const permitted = await allow("oubli-ip", clientIp(request), { limit: 10, seconds: 900 }) && await allow("oubli-adresse", email, { limit: 3, seconds: 900 })
    if (!permitted) return failure("Trop de demandes. Réessayez dans quinze minutes.", 429)

    after(async () => {
      try {
        if (!isAdminEmail(email)) return
        const token = await createResetToken()
        // L’adresse du site vient de la configuration, jamais de l’en-tête Host envoyé par le visiteur.
        if (token) await deliver(resetMessage(email, `${site.origin}/admin/login/nouveau?jeton=${token}`, RESET_MINUTES), "mot-de-passe-oublie")
      } catch { console.warn("Ekwip: lien d’administration non envoyé") }
    })
    return json({ success: true })
  } catch (error) {
    return errorResponse(error)
  }
}

const change = z.object({ token: z.string().max(2048), password: z.string().max(200) })

/** Enregistre le nouveau mot de passe. Le lien ne sert plus ensuite : il porte l’empreinte de l’ancien. */
export async function PUT(request: Request) {
  try {
    if (!sameSite(request)) return failure("Origine non autorisée.", 403)
    const who = clientIp(request)
    if (!await allow("nouveau-ip", who, { limit: 10, seconds: 900 })) return failure("Trop de tentatives. Réessayez dans quinze minutes.", 429)
    const { token, password } = await readJson(request, change, 4096)
    if (password.length < PASSWORD_MIN) return failure(`Choisissez un mot de passe de ${PASSWORD_MIN} caractères au minimum.`, 400)
    const email = await resetAdminPassword(token, password)
    if (!email) return failure("Ce lien n’est plus valable. Demandez-en un nouveau.", 410)
    // Les essais ratés avec l’ancien mot de passe ne bloquent pas la connexion avec le nouveau.
    await forget("connexion", who)
    after(() => deliver(passwordChangedMessage(email), "mot-de-passe-change").catch(() => {}))
    return json({ success: true })
  } catch (error) {
    return errorResponse(error)
  }
}
