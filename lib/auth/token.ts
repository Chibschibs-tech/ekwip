import { createHmac, timingSafeEqual } from "node:crypto"

/** Au moins 32 caractères, sinon les espaces protégés restent fermés. */
export function secret(): string | null {
  const value = process.env.SESSION_SECRET?.trim() ?? ""
  return value.length >= 32 ? value : null
}

export type Purpose = "admin" | "client" | "admin-reset" | "client-link" | "rate-limit"

function mac(purpose: Purpose, body: string, key: string) {
  // Une clé par usage : un lien envoyé par e-mail ne peut pas servir de session, et inversement.
  const derived = createHmac("sha256", key).update("ekwip/" + purpose).digest()
  return createHmac("sha256", derived).update(body).digest()
}

export function sign(purpose: Purpose, payload: Record<string, unknown>, lifetimeSeconds: number): string | null {
  const key = secret()
  if (!key) return null
  const now = Math.floor(Date.now() / 1000)
  const body = Buffer.from(JSON.stringify({ ...payload, iat: now, exp: now + lifetimeSeconds })).toString("base64url")
  return body + "." + mac(purpose, body, key).toString("base64url")
}

export function verify(purpose: Purpose, token: string | undefined | null): Record<string, unknown> | null {
  const key = secret()
  if (!key || !token || token.length > 2048) return null
  const [body, signature, extra] = token.split(".")
  if (!body || !signature || extra !== undefined) return null
  const expected = mac(purpose, body, key)
  const received = Buffer.from(signature, "base64url")
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"))
    if (typeof payload?.exp !== "number" || payload.exp <= Date.now() / 1000) return null
    return payload
  } catch {
    return null
  }
}

/** Empreinte non réversible, pour ne pas conserver d’adresse IP en clair. */
export function pseudonym(value: string): string {
  return mac("rate-limit", value, secret() ?? "ekwip-sans-secret").toString("base64url").slice(0, 22)
}
