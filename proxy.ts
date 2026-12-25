import { NextResponse, type NextRequest } from "next/server"
import { ADMIN_COOKIE, readAdminSession } from "@/lib/auth/admin"

/**
 * Tout /admin et toute l’API sont fermés par défaut. Seuls les accès listés ici sont publics.
 * Chaque route réservée vérifie aussi la session elle-même (lib/admin-guard.ts).
 */
const PUBLIC = new Set([
  "GET /api/products", "GET /api/categories", "GET /api/brands", "GET /api/banners", "GET /api/blog-posts",
  "POST /api/orders", "POST /api/quote-requests", "POST /api/contact", "POST /api/contact-coming-soon",
  "GET /api/admin/session", "POST /api/admin/session", "DELETE /api/admin/session",
  "GET /admin/login",
])

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/\/+$/, "")
  const method = request.method === "HEAD" ? "GET" : request.method
  if (PUBLIC.has(method + " " + path)) return NextResponse.next()
  if (readAdminSession(request.cookies.get(ADMIN_COOKIE)?.value)) return NextResponse.next()
  if (path.startsWith("/api")) {
    return NextResponse.json({ error: "Connexion requise." }, { status: 401, headers: { "Cache-Control": "no-store" } })
  }
  return NextResponse.redirect(new URL("/admin/login", request.url))
}

export const config = { matcher: ["/admin/:path*", "/api/:path*"] }
