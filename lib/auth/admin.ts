import { configured, fingerprint, normalize, type Account } from "./account"
import { hashPassword, parseHash, verifyPassword } from "./password"
import { replacedHash, replaceHash } from "./admin-store"
import { sign, verify } from "./token"

export { ADMIN_COOKIE, adminConfigured } from "./account"
export const ADMIN_SESSION_SECONDS = 12 * 60 * 60
export const RESET_MINUTES = 30
export const PASSWORD_MIN = 12

export type AdminSession = { email: string; expiresAt: number }

// Un mot de passe choisi par le lien « oublié » est gardé en base. Il remplace celui de l’environnement
// tant que ADMIN_PASSWORD_HASH ne change pas : modifier cette variable reste l’accès de secours.
const storageKey = ({ email, hash }: Account) => "mdp-" + fingerprint(email + "\n" + hash)

async function account() {
  const base = configured()
  if (!base) return null
  const replaced = await replacedHash(storageKey(base))
  const hash = replaced && parseHash(replaced) ? replaced : base.hash
  // Changer le mot de passe ferme les sessions déjà ouvertes et annule les liens déjà envoyés.
  return { email: base.email, hash, version: fingerprint(hash) }
}

export const isAdminEmail = (email: string) => configured()?.email === normalize(email)

export async function signInAdmin(email: string, password: string): Promise<string | null> {
  const admin = await account()
  if (!admin) return null
  // Le mot de passe est toujours vérifié : le temps de réponse ne révèle pas l’adresse du compte.
  const validPassword = await verifyPassword(password, admin.hash)
  if (!validPassword || normalize(email) !== admin.email) return null
  return sign("admin", { sub: admin.email, v: admin.version }, ADMIN_SESSION_SECONDS)
}

export async function readAdminSession(token: string | undefined | null): Promise<AdminSession | null> {
  const payload = verify("admin", token)
  if (!payload) return null
  const admin = await account()
  if (!admin || payload.sub !== admin.email || payload.v !== admin.version) return null
  return { email: admin.email, expiresAt: Number(payload.exp) }
}

export async function createResetToken(): Promise<string | null> {
  const admin = await account()
  return admin && sign("admin-reset", { sub: admin.email, v: admin.version }, RESET_MINUTES * 60)
}

/** Adresse du compte si le lien est encore valable. Il ne l’est plus dès que le mot de passe a changé. */
export async function readResetToken(token: string | undefined | null): Promise<string | null> {
  const payload = verify("admin-reset", token)
  if (!payload) return null
  const admin = await account()
  return admin && payload.sub === admin.email && payload.v === admin.version ? admin.email : null
}

export async function resetAdminPassword(token: string, password: string): Promise<string | null> {
  const email = await readResetToken(token)
  const base = configured()
  if (!email || !base || password.length < PASSWORD_MIN) return null
  await replaceHash(storageKey(base), email, await hashPassword(password))
  return email
}
