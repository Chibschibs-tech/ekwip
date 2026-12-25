import { NextResponse, type NextRequest } from "next/server"
import { ADMIN_COOKIE, readAdminSession } from "@/lib/auth/admin"

/**
 * Premier contrôle de l’administration. Chaque route /api/admin et la mise en page
 * /admin vérifient à nouveau la session : ce fichier n’est jamais la seule protection.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (pathname === "/admin/login" || pathname === "/api/admin/session") return NextResponse.next()
  if (readAdminSession(request.cookies.get(ADMIN_COOKIE)?.value)) return NextResponse.next()
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Connexion requise." }, { status: 401, headers: { "Cache-Control": "no-store" } })
  }
  const login = new URL("/admin/login", request.url)
  if (pathname !== "/admin") login.searchParams.set("suite", pathname)
  return NextResponse.redirect(login)
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] }
