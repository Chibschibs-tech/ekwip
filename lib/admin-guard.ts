import "server-only"
import { NextResponse } from "next/server"
import { ADMIN_COOKIE, readAdminSession } from "./auth/admin"
import { sameSite } from "./submissions"

function cookie(request: Request, name: string) {
  for (const part of request.headers.get("cookie")?.split(";") ?? []) {
    const [key, ...value] = part.trim().split("=")
    if (key === name) return value.join("=")
  }
}

export const isAdmin = (request: Request) => readAdminSession(cookie(request, ADMIN_COOKIE)) !== null

/** À appeler en tête de chaque route réservée : renvoie le refus, ou null si l’accès est permis. */
export function requireAdmin(request: Request): NextResponse | null {
  const refuse = (error: string, status: number) =>
    NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } })
  if (!isAdmin(request)) return refuse("Connexion requise.", 401)
  if (request.method !== "GET" && !sameSite(request)) return refuse("Origine non autorisée.", 403)
  return null
}
