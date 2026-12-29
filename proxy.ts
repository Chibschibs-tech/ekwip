import { NextResponse, type NextRequest } from "next/server"
import { ADMIN_COOKIE, plausibleAdminToken } from "@/lib/auth/account"

const open = new Set(["/admin/login", "/admin/login/oubli", "/admin/login/nouveau", "/api/admin/session", "/api/admin/password"])

/**
 * Premier tri de l’administration, sans la base. Chaque route /api/admin et la mise en page
 * /admin vérifient ensuite la session complète : ce fichier n’est jamais la seule protection.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  if (open.has(pathname)) return NextResponse.next()
  if (plausibleAdminToken(request.cookies.get(ADMIN_COOKIE)?.value)) return NextResponse.next()
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Connexion requise." }, { status: 401, headers: { "Cache-Control": "no-store" } })
  }
  const login = new URL("/admin/login", request.url)
  if (pathname !== "/admin") login.searchParams.set("suite", pathname)
  return NextResponse.redirect(login)
}

export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] }
