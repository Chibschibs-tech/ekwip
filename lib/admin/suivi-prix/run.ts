import "server-only"
import { configured } from "../../auth/account"
import { send } from "../../mail"
import { isWaiting, stockWaiting } from "./compare"
import { pricesMessage } from "./message"
import { allowedByRobots, JOUTECH, pageAddress, readPage, type Offer } from "./page"
import { claimReport, currentState, finishRun, keysOf, openRun, prepareTables, releaseRun, saveOffers, saveProgress, watchedProducts } from "./store"

/** Le robot se présente sous son vrai nom et lit deux pages à la fois. */
const AGENT = "EkwipPrix/1.0 (+https://ekwip.ma; contact@ekwip.ma)"
const TOGETHER = 2
const LEASE = 90
type Get = (url: string) => Promise<Response>
const get: Get = url => fetch(url, { headers: { "User-Agent": AGENT, Accept: "text/html,text/plain" }, redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(20_000) })

class Refused extends Error {}

async function page(number: number, fetcher: Get): Promise<{ offers: Offer[]; lastPage: number } | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetcher(pageAddress(number))
      if (response.status === 200) {
        const read = readPage(await response.text())
        return read.offers.length ? read : null
      }
      await response.body?.cancel()
      // Un refus est respecté : pas d’autre essai, pas de détour.
      if ([401, 403, 429].includes(response.status)) throw new Refused(`Joutech refuse la lecture automatique (réponse ${response.status}).`)
      if (response.status === 404) return null
    } catch (error) {
      if (error instanceof Refused) throw error
    }
  }
  return null
}

export type Progress = { state: "faite" | "occupée" | "en cours" | "finie"; page?: number; pages?: number; problem?: string | null }

/** Avance la lecture pendant le temps donné. L’appel suivant reprend à la page où elle s’est arrêtée. */
export async function advance({ force = false, seconds, fetcher = get }: { force?: boolean; seconds: number; fetcher?: Get }): Promise<Progress> {
  const until = Date.now() + seconds * 1000
  await prepareTables()
  const opened = await openRun(force, LEASE)
  if ("state" in opened) return { state: opened.state }
  const { run } = opened
  const end = async (problem: string | null, refused = false): Promise<Progress> => {
    await finishRun(run, problem, refused)
    return { state: "finie", page: run.lastPage, pages: run.lastPage, problem }
  }
  try {
    if (run.nextPage === 1) {
      const robots = await fetcher(JOUTECH + "/robots.txt").then(response => (response.status === 200 ? response.text() : "")).catch(() => "")
      if (!allowedByRobots(robots, "/shop/page/2/")) return await end("Joutech ferme désormais ses pages de liste aux robots.", true)
    }
    const known = keysOf(await watchedProducts())
    while (run.nextPage <= run.lastPage && Date.now() < until) {
      // La première page dit combien il y en a.
      const numbers = run.nextPage === 1 ? [1] : Array.from({ length: Math.min(TOGETHER, run.lastPage - run.nextPage + 1) }, (_, index) => run.nextPage + index)
      const read = await Promise.all(numbers.map(number => page(number, fetcher)))
      if (run.nextPage === 1) {
        if (!read[0]) return await end("La page des produits de Joutech est illisible : elle a peut-être changé de présentation.")
        run.lastPage = Math.min(read[0].lastPage, 1000)
      }
      const offers = read.flatMap(item => item?.offers ?? [])
      await saveOffers(offers, known)
      run.seen += offers.length
      run.failed += read.filter(item => !item).length
      run.nextPage += numbers.length
      await saveProgress(run, LEASE)
      if (run.failed > 5 && run.failed > run.nextPage / 10) return await end(`Lecture interrompue : ${run.failed} pages illisibles.`)
    }
    if (run.nextPage > run.lastPage) return await end(null)
    await releaseRun(run)
    return { state: "en cours", page: run.nextPage - 1, pages: run.lastPage }
  } catch (error) {
    if (error instanceof Refused) return end(error.message, true)
    await releaseRun(run).catch(() => {})
    throw error
  }
}

/** E-mail du matin : seulement si un prix ou une disponibilité a bougé, ou au premier jour d’une panne. */
export async function report(problem: string | null, transport: typeof send = send): Promise<"envoyé" | "rien" | "échec"> {
  const to = configured()?.email
  if (!to) return "rien"
  const { lines, missing } = await currentState()
  if (!problem && !lines.length) return "rien"
  const claim = await claimReport(problem)
  if (!claim || claim.known) return "rien"
  const recent = (at: string | null) => claim.first || (at !== null && at >= claim.since)
  const waiting = lines.filter(isWaiting), stock = lines.filter(stockWaiting)
  const moved = waiting.filter(line => recent(line.changedAt)), movedStock = stock.filter(line => recent(line.stockChangedAt))
  if (!problem && !moved.length && !movedStock.length) return "rien"
  const message = pricesMessage(to, { problem, first: claim.first, moved, stock: movedStock, waiting: waiting.length, stockWaiting: stock.length, missing: missing.length })
  const { data, error } = await transport(message, "prix-joutech/" + new Date().toISOString().slice(0, 10))
  if (data?.id && !error) return "envoyé"
  console.warn("Ekwip mail prix-joutech", error?.statusCode ?? "unavailable")
  return "échec"
}
