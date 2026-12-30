import { advance, report } from "@/lib/admin/suivi-prix/run"
import { lastPush, prepareTables } from "@/lib/admin/suivi-prix/store"
import { failure, json } from "@/lib/http"

export const maxDuration = 300
export const dynamic = "force-dynamic"

/**
 * Appelée par Vercel (vercel.json) trois fois de suite chaque matin : chaque appel reprend où le précédent s’est arrêté.
 * Un appel extérieur ne peut rien de plus : une lecture et un rapport par jour au plus, aucun prix modifié, aucune donnée renvoyée.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  if (secret && request.headers.get("authorization") !== "Bearer " + secret) return failure("Accès refusé.", 401)
  try {
    await prepareTables()
    // Si le fournisseur envoie lui-même ses modifications, ses pages ne sont pas lues.
    const pushed = await lastPush(), silent = pushed !== null && Date.now() - Date.parse(pushed) > 7 * 86_400_000
    const { state, problem = null } = pushed
      ? { state: "finie" as const, problem: silent ? "Le fournisseur n’envoie plus de modification depuis une semaine. Demandez-lui si l’envoi est toujours actif." : null }
      : await advance({ seconds: 240 })
    if (state === "finie" || state === "faite") await report(problem)
    return json({ state })
  } catch (error) {
    console.error("Ekwip: suivi des prix", error)
    return failure("Lecture impossible.", 500)
  }
}
