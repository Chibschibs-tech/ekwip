import { z } from "zod"
import { cookies } from "next/headers"
import { ADMIN_COOKIE, ADMIN_SESSION_SECONDS, adminConfigured, signInAdmin } from "@/lib/auth/admin"
import { errorResponse, failure, json, readJson } from "@/lib/http"
import { sameSite } from "@/lib/origin"
import { allow, clientIp } from "@/lib/rate-limit"

const credentials = z.object({ email: z.string().max(254), password: z.string().min(1).max(200) })

export async function POST(request: Request) {
  try {
    if (!sameSite(request)) return failure("Origine non autorisée.", 403)
    if (!adminConfigured()) {
      return failure("L’administration n’est pas configurée : renseignez ADMIN_EMAIL, ADMIN_PASSWORD_HASH et SESSION_SECRET.", 503)
    }
    if (!await allow("connexion", clientIp(request), { limit: 10, seconds: 900 })) {
      return failure("Trop de tentatives. Réessayez dans quinze minutes.", 429)
    }
    const { email, password } = await readJson(request, credentials, 4096)
    const token = await signInAdmin(email, password)
    if (!token) return failure("Identifiants incorrects.", 401)
    ;(await cookies()).set(ADMIN_COOKIE, token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: ADMIN_SESSION_SECONDS,
    })
    return json({ success: true })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function DELETE(request: Request) {
  if (!sameSite(request)) return failure("Origine non autorisée.", 403)
  ;(await cookies()).delete(ADMIN_COOKIE)
  return json({ success: true })
}
