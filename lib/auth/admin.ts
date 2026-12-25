import { createHash } from "node:crypto"
import { parseHash, verifyPassword } from "./password"
import { secret, sign, verify } from "./token"

export const ADMIN_COOKIE = "ekwip_admin"
export const ADMIN_SESSION_SECONDS = 12 * 60 * 60

export type AdminSession = { email: string; expiresAt: number }

// Compte d’administration unique, défini dans l’environnement. Tant qu’une valeur manque
// ou n’a pas le bon format, personne ne peut se connecter.
function account() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
  const hash = process.env.ADMIN_PASSWORD_HASH?.trim()
  if (!email || !hash || !parseHash(hash) || !secret()) return null
  // Changer le mot de passe ferme les sessions déjà ouvertes.
  return { email, hash, version: createHash("sha256").update(hash).digest("base64url").slice(0, 16) }
}

export const adminConfigured = () => account() !== null

export async function signInAdmin(email: string, password: string): Promise<string | null> {
  const admin = account()
  if (!admin) return null
  // Le mot de passe est toujours vérifié : le temps de réponse ne révèle pas l’adresse du compte.
  const validPassword = await verifyPassword(password, admin.hash)
  if (!validPassword || email.trim().toLowerCase() !== admin.email) return null
  return sign("admin", { sub: admin.email, v: admin.version }, ADMIN_SESSION_SECONDS)
}

export function readAdminSession(token: string | undefined | null): AdminSession | null {
  const admin = account()
  if (!admin) return null
  const payload = verify("admin", token)
  if (!payload || payload.sub !== admin.email || payload.v !== admin.version) return null
  return { email: admin.email, expiresAt: Number(payload.exp) }
}
