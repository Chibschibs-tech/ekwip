import { NextResponse } from "next/server"
import { allowedByRobots, pageAddress, readPage } from "@/lib/essai/page"

export const dynamic = "force-static"

/** Essai jetable, jamais publié : le serveur peut-il lire deux pages de Joutech ? Rien n’est enregistré. */
export async function GET() {
  const headers = { "User-Agent": "EkwipPrix/1.0 (+https://ekwip.ma; contact@ekwip.ma)", Accept: "text/html,text/plain" }
  const robots = await fetch("https://joutech.ma/robots.txt", { headers })
  const allowed = allowedByRobots(await robots.text(), "/shop/page/2/")
  const out = []
  if (allowed) for (const number of [1, 2]) {
    const start = Date.now()
    const response = await fetch(pageAddress(number), { headers, redirect: "manual", signal: AbortSignal.timeout(20_000) })
    const read = readPage(await response.text())
    out.push({ status: response.status, ms: Date.now() - start, lastPage: read.lastPage, count: read.offers.length,
      offers: read.offers.map(({ reference, codes, price, inStock }) => ({ reference, codes, price, inStock })) })
  }
  // La compilation échoue si une page est refusée ou illisible.
  const good = out.length === 2 && out.every(page => page.status === 200 && page.lastPage > 300 && page.count === 12 && page.offers.filter(offer => offer.price).length >= 8 && page.offers.filter(offer => offer.reference).length >= 10)
  if (!good) throw new Error("Essai Joutech : " + JSON.stringify({ allowed, robots: robots.status, out }))
  return NextResponse.json({ robots: robots.status, allowed, out }, { headers: { "Cache-Control": "no-store" } })
}
