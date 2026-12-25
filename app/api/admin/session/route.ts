import { NextResponse } from "next/server"
import { cookies } from "next/headers"
import { z } from "zod"
import { ADMIN_COOKIE, ADMIN_SESSION_SECONDS, adminConfigured, readAdminSession, signInAdmin } from "@/lib/auth/admin"
import { readBody, sameSite } from "@/lib/submissions"

const credentials = z.object({ email: z.string().max(254), password: z.string().min(1).max(200) })
const reply = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })

// Compteur propre à chaque instance : il ralentit les essais en série, en plus du coût de scrypt.
const attempts = new Map<string, { count: number; resetAt: number }>()
function tooMany(request: Request) {
  const who = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "inconnue"
  const now = Date.now()
  const current = attempts.get(who)
  if (!current || current.resetAt <= now) {
    if (attempts.size > 5000) attempts.clear()
    attempts.set(who, { count: 1, resetAt: now + 15 * 60_000 })
    return false
  }
  return ++current.count > 10
}

export async function GET() {
  const session = readAdminSession((await cookies()).get(ADMIN_COOKIE)?.value)
  return reply({ email: session?.email ?? null })
}

export async function POST(request: Request) {
  if (!sameSite(request)) return reply({ error: "Origine non autorisée." }, 403)
  if (!adminConfigured()) {
    return reply({ error: "L’administration n’est pas configurée : renseignez ADMIN_EMAIL, ADMIN_PASSWORD_HASH et SESSION_SECRET." }, 503)
  }
  if (tooMany(request)) return reply({ error: "Trop de tentatives. Réessayez dans quinze minutes." }, 429)
  const input = credentials.safeParse(await readBody(request, 4096).then(JSON.parse).catch(() => null))
  const token = input.success ? await signInAdmin(input.data.email, input.data.password) : null
  if (!token) return reply({ error: "Identifiants incorrects." }, 401)
  ;(await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: ADMIN_SESSION_SECONDS,
  })
  return reply({ success: true })
}

export async function DELETE(request: Request) {
  if (!sameSite(request)) return reply({ error: "Origine non autorisée." }, 403)
  ;(await cookies()).delete(ADMIN_COOKIE)
  return reply({ success: true })
}
