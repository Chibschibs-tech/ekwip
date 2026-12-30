import type { Metadata } from "next"
import Link from "next/link"
import { Breadcrumb } from "@/components/shop/breadcrumb"
import { CategoryIcon } from "@/components/shop/visual"
import { WhatsAppFloat } from "@/components/shop/whatsapp"
import { guideOf, mainPrices } from "@/lib/catalogue/guides"
import { getCatalogue } from "@/lib/catalogue/store"
import { formatPrice, FREE_SHIPPING_FROM, SHIPPING_FEE } from "@/lib/commerce"
import { site, whatsapp } from "@/lib/site"
import { QuoteForm } from "./form"

const title = "Matériel informatique pour entreprise au Maroc : devis"
const description = "PC, écrans, imprimantes, réseau, serveurs : décrivez le matériel à équiper et recevez un seul devis, avec les prix HT et TTC. Ekwip, Casablanca."
const url = site.origin + "/devis-informatique"

export const metadata: Metadata = {
  title, description, alternates: { canonical: url },
  openGraph: { type: "website", locale: "fr_MA", siteName: "Ekwip", url, title, description, images: [site.shopImage] },
}
// Lue à la demande : les nombres et les prix viennent du catalogue.
export const dynamic = "force-dynamic"

const short = (amount: number) => formatPrice(amount).replace(/,00/, "")
const steps = [
  ["Vous décrivez le besoin", "Une liste précise ou une simple idée : nombre de postes, usages, ville de livraison."],
  ["Nous vérifions", "Références, quantités, disponibilité et délai sont contrôlés avant le devis."],
  ["Vous recevez une proposition", "Un seul devis, avec les prix, les disponibilités et les services convenus."],
]

export default async function QuotePage() {
  const catalogue = await getCatalogue().catch(error => { console.error("Ekwip: catalogue", error); return null })
  const families = (catalogue?.categories ?? []).filter(category => category.count > 0).map(category => {
    const guide = guideOf(category.slug)
    const prices = guide ? mainPrices(guide, catalogue!.entries.map(entry => entry.detail).filter(product => product.category?.slug === category.slug)) : []
    return { ...category, from: prices.length ? Math.min(...prices) : null }
  })
  return (
    <>
      <div className="bg-mist">
        <div className="cadre pb-10 pt-5 lg:pb-16 lg:pt-7">
          <Breadcrumb items={[{ name: "Devis pour entreprise", href: "/devis-informatique" }]} />
          <div className="mt-5 grid gap-8 lg:mt-8 lg:grid-cols-[1fr_520px] lg:grid-rows-[auto_1fr] lg:gap-x-[6%] lg:gap-y-0">
            <div className="lg:pt-6">
              <h1 className="text-[32px] leading-[1.1] lg:text-[52px]">Équipez votre entreprise avec un seul devis.</h1>
              <p className="mt-4 max-w-[54ch] text-[17px] text-steel">Ordinateurs, écrans, imprimantes, réseau, serveurs : dites-nous ce qu’il faut et combien. Nous préparons une proposition complète, livrée au Maroc.</p>
            </div>
            {/* Sur téléphone, le formulaire passe avant les détails : c’est ce que cherche un visiteur venu d’une annonce. */}
            <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1"><QuoteForm /></div>
            <div>
              <ul className="lg:mt-6 max-w-[54ch] divide-y divide-line border-y border-line">
                {catalogue && <li className="py-3"><b className="font-display">{catalogue.entries.length} références</b> avec prix HT et TTC affichés dans la boutique.</li>}
                <li className="py-3"><b className="font-display">Achat ou location.</b> <span className="text-steel">Vous pouvez aussi <Link href="/rento" className="lien">étaler le budget avec Rento</Link>.</span></li>
                <li className="py-3"><b className="font-display">Règlement à la livraison ou par virement.</b> <span className="text-steel">Livraison {short(SHIPPING_FEE)}, offerte à partir de {short(FREE_SHIPPING_FROM)} HT pour une commande en ligne.</span></li>
              </ul>
              <p className="mt-6 text-[17px]">Vous préférez en parler ? <a href={"tel:" + site.phone} className="lien whitespace-nowrap">{site.phoneLabel}</a> ou <a href={whatsapp("Bonjour Ekwip, je cherche du matériel pour mon entreprise.")} rel="noopener noreferrer" className="lien">WhatsApp</a>.</p>
            </div>
          </div>
        </div>
      </div>

      <section aria-labelledby="etapes" className="cadre py-10 lg:py-16">
        <h2 id="etapes" className="text-2xl lg:text-[34px]">Comment se passe la demande ?</h2>
        <ol className="mt-5 grid gap-x-10 lg:grid-cols-3">
          {steps.map(([name, text], index) => <li key={name} className="border-t border-line py-5"><h3 className="text-lg"><span className="mr-2 text-blue">{index + 1}.</span>{name}</h3><p className="mt-1 text-steel">{text}</p></li>)}
        </ol>
      </section>

      {families.length > 0 && (
        <section aria-labelledby="familles" className="cadre pb-12 lg:pb-20">
          <h2 id="familles" className="text-2xl lg:text-[34px]">Ce que nous fournissons</h2>
          <ul className="mt-5 grid gap-x-10 sm:grid-cols-2 lg:grid-cols-3">
            {families.map(family => (
              <li key={family.id}>
                <Link href={"/boutique/" + family.slug} className="group flex min-h-[64px] items-center gap-3.5 border-b border-line py-2.5">
                  <CategoryIcon category={family.name} className="h-7 w-7 shrink-0 text-blue" />
                  <span className="titre flex-1 text-navy group-hover:text-blue">{family.name}</span>
                  <span className="text-right text-[13px] tabular-nums text-steel">{family.from === null ? `${family.count} produit${family.count > 1 ? "s" : ""}` : `dès ${short(family.from)} HT`}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <WhatsAppFloat text="Bonjour Ekwip, je cherche du matériel pour mon entreprise." />
    </>
  )
}
