import "server-only"
import { pseudonym } from "./auth/token"
import { pgCode, sql, UNDEFINED_TABLE } from "./db"

type Rule = { limit: number; seconds: number }

const memory = new Map<string, { count: number; resetAt: number }>()
let tableMissing = false

function countInMemory(key: string, { seconds }: Rule) {
  const now = Date.now()
  const current = memory.get(key)
  if (!current || current.resetAt <= now) {
    if (memory.size > 5000) for (const [k, v] of memory) if (v.resetAt <= now) memory.delete(k)
    memory.set(key, { count: 1, resetAt: now + seconds * 1000 })
    return 1
  }
  return ++current.count
}

/**
 * Compte une tentative et indique si elle est permise. Le compteur est partagé en base
 * (migration 008). Sans cette table, chaque instance garde le sien : la protection reste
 * active, mais moins stricte.
 */
export async function allow(action: string, who: string, rule: Rule): Promise<boolean> {
  const key = action + ":" + pseudonym(who)
  if (countInMemory(key, rule) > rule.limit) return false
  if (tableMissing) return true
  try {
    const [row] = await sql<{ count: number }>`
      INSERT INTO rate_limits (key, count, reset_at)
      VALUES (${key}, 1, now() + ${rule.seconds} * interval '1 second')
      ON CONFLICT (key) DO UPDATE SET
        count = CASE WHEN rate_limits.reset_at <= now() THEN 1 ELSE rate_limits.count + 1 END,
        reset_at = CASE WHEN rate_limits.reset_at <= now() THEN EXCLUDED.reset_at ELSE rate_limits.reset_at END
      RETURNING count`
    if (Math.random() < 0.02) await sql`DELETE FROM rate_limits WHERE reset_at < now() - interval '1 day'`
    return Number(row.count) <= rule.limit
  } catch (error) {
    if (pgCode(error) === UNDEFINED_TABLE) tableMissing = true
    else console.warn("Ekwip: compteur de requêtes indisponible")
    return true
  }
}

/** Remet un compteur à zéro. */
export async function forget(action: string, who: string) {
  const key = action + ":" + pseudonym(who)
  memory.delete(key)
  if (!tableMissing) await sql`DELETE FROM rate_limits WHERE key = ${key}`.catch(() => {})
}

export function clientIp(request: Request): string {
  // Sur Vercel, ces en-têtes sont écrits par la plateforme.
  return request.headers.get("x-real-ip")?.trim() ||
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "inconnue"
}
