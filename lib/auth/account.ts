import { createHash } from "node:crypto"
import { parseHash } from "./password"
import { secret, verify } from "./token"

export const ADMIN_COOKIE = "ekwip_admin"
export type Account = { email: string; hash: string }

export const fingerprint = (value: string) => createHash("sha256").update(value).digest("base64url").slice(0, 16)
export const normalize = (email: string) => email.trim().toLowerCase()

// Compte d’administration unique, défini dans l’environnement. Tant qu’une valeur manque
// ou n’a pas le bon format, personne ne peut se connecter.
export function configured(): Account | null {
  const email = normalize(process.env.ADMIN_EMAIL ?? "")
  const hash = process.env.ADMIN_PASSWORD_HASH?.trim()
  return email && hash && parseHash(hash) && secret() ? { email, hash } : null
}
export const adminConfigured = () => configured() !== null

/** Signature, durée et adresse, sans la base : premier tri de proxy.ts, jamais une autorisation. */
export function plausibleAdminToken(token: string | undefined | null): boolean {
  const admin = configured()
  return admin !== null && verify("admin", token)?.sub === admin.email
}
