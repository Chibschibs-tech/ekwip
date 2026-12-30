import Link from "next/link"
import { rangeAddress, type Range } from "@/lib/catalogue/gammes"
import { FREE_SHIPPING_FROM, formatPrice, SHIPPING_FEE, withVat } from "@/lib/commerce"

const short = (amount: number) => formatPrice(amount).replace(/,00/, "")

/** Liens vers les gammes les plus cherchées. */
export function RangeLinks({ ranges, title = "Gammes recherchées" }: { ranges: { range: Range; count: number }[]; title?: string }) {
  if (ranges.length === 0) return null
  return (
    <nav aria-label={title} className="cadre pb-6">
      <ul className="flex flex-wrap gap-2">
        {ranges.map(({ range, count }) => (
          <li key={range.slug}>
            <Link href={rangeAddress(range)} className="flex min-h-[44px] items-center gap-2 rounded-lg border border-[#b1c3d4] px-3.5 text-[15px] text-navy hover:border-blue hover:bg-mist">
              {range.name}<span className="text-[13px] tabular-nums text-steel">{count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** Conseils d’achat et prix constatés dans le catalogue du jour. Aucun prix n’est écrit à la main. */
export function BuyingGuide({ name, one, tips, prices }: { name: string; one: string; tips: [string, string][]; prices: number[] }) {
  const low = Math.min(...prices), high = Math.max(...prices)
  return (
    <section aria-labelledby="conseils" className="border-t border-line bg-white">
      <div className="cadre grid gap-x-[6%] gap-y-8 py-10 lg:grid-cols-[38%_1fr] lg:py-14">
        <div>
          <h2 id="conseils" className="text-2xl lg:text-[30px]">Quel est le prix {one} au Maroc ?</h2>
          <p className="mt-3 text-steel">{prices.length > 0 && <>Dans notre catalogue, {low === high ? <>le prix est de <b className="font-display text-ink">{short(low)} HT</b>, soit {short(withVat(low))} TTC</>
            : <>les prix vont de <b className="font-display text-ink">{short(low)}</b> à <b className="font-display text-ink">{short(high)} HT</b>, soit de {short(withVat(low))} à {short(withVat(high))} TTC</>}. </>}
            La livraison au Maroc coûte {short(SHIPPING_FEE)}, offerte à partir de {short(FREE_SHIPPING_FROM)} HT. Vous réglez à la livraison ou par virement.</p>
          <p className="mt-3 text-steel">Nous confirmons le stock et le délai avant toute expédition. Plusieurs appareils à acheter&nbsp;? <Link href="/devis-informatique" className="lien">Demandez un devis</Link>.</p>
        </div>
        <div>
          <h2 className="text-xl">Bien choisir : {name}</h2>
          <dl className="mt-3 divide-y divide-line border-y border-line">
            {tips.map(([title, text]) => <div key={title} className="grid gap-x-6 gap-y-1 py-3.5 sm:grid-cols-[180px_1fr]"><dt className="titre text-navy">{title}</dt><dd className="text-steel">{text}</dd></div>)}
          </dl>
        </div>
      </div>
    </section>
  )
}
