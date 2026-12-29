import "server-only"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { ADMIN_COOKIE, readAdminSession } from "./admin"

/** Contrôle côté serveur des pages d’administration, en plus de proxy.ts. */
export async function requireAdmin() {
  const session = await readAdminSession((await cookies()).get(ADMIN_COOKIE)?.value)
  if (!session) redirect("/admin/login")
  return session
}
