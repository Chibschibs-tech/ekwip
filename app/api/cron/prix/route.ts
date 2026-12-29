import { advance, report } from "@/lib/admin/suivi-prix/run"
import { failure, json } from "@/lib/http"

export const maxDuration = 300
export const dynamic = "force-dynamic"

/**
 * Appelée par Vercel (vercel.json) trois fois de suite chaque matin : chaque appel reprend où le précédent s’est arrêté.
 * Un appel extérieur ne peut rien de plus : une lecture par jour au plus, aucun prix modifié, aucune donnée renvoyée.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  if (secret && request.headers.get("authorization") !== "Bearer " + secret) return failure("Accès refusé.", 401)
  try {
    const { state } = await advance({ seconds: 240 })
    if (state === "finie" || state === "faite") await report()
    return json({ state })
  } catch (error) {
    console.error("Ekwip: lecture des prix", error)
    return failure("Lecture impossible.", 500)
  }
}
