import { NextResponse } from "next/server"
import { allowedByRobots, pageAddress, readPage } from "@/lib/essai/page"

export const dynamic = "force-dynamic"
export const maxDuration = 60

/** Essai jetable, jamais publié : le serveur peut-il lire deux pages de Joutech ? Rien n’est enregistré. */
export async function GET() {
  const headers = { "User-Agent": "EkwipPrix/1.0 (+https://ekwip.ma; contact@ekwip.ma)", Accept: "text/html,text/plain" }
  const robots = await fetch("https://joutech.ma/robots.txt", { headers, cache: "no-store" })
  const allowed = allowedByRobots(await robots.text(), "/shop/page/2/")
  const out = []
  if (allowed) for (const number of [1, 2]) {
    const start = Date.now()
    const response = await fetch(pageAddress(number), { headers, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(20_000) })
    const read = readPage(await response.text())
    out.push({ status: response.status, ms: Date.now() - start, lastPage: read.lastPage, count: read.offers.length,
      offers: read.offers.map(({ reference, codes, price, inStock }) => ({ reference, codes, price, inStock })) })
  }
  return NextResponse.json({ robots: robots.status, allowed, out }, { headers: { "Cache-Control": "no-store" } })
}
