import type { Metadata } from "next"
import Link from "next/link"
import { Breadcrumb } from "@/components/shop/breadcrumb"
import { QuoteBand } from "@/components/shop/listing"
import { Unavailable } from "@/components/shop/unavailable"
import { getCatalogue } from "@/lib/catalogue/store"
import { site } from "@/lib/site"

export const dynamic = "force-dynamic"

const title = "Marques de matériel informatique"
const description = "Retrouvez par marque les ordinateurs, imprimantes, équipements réseau et accessoires proposés par Ekwip aux entreprises au Maroc."
export const metadata: Metadata = {
  title, description, alternates: { canonical: site.origin + "/marques" },
  openGraph: { type: "website", locale: "fr_MA", siteName: "Ekwip", url: site.origin + "/marques", title, description, images: [site.shopImage] },
}

export default async function BrandsPage() {
  const catalogue = await getCatalogue().catch(error => { console.error("Ekwip: catalogue", error); return null })
  if (!catalogue) return <Unavailable />
  const brands = catalogue.brands.filter(brand => brand.count > 0)
  return (
    <>
      <section className="border-b border-line bg-[linear-gradient(108deg,#fbfcfe_8%,#f1f6fb_55%,#e1ecf6)]">
        <div className="cadre py-6 lg:py-9">
          <Breadcrumb items={[{ name: "Marques", href: "/marques" }]} />
          <h1 className="mt-5 text-[32px] lg:text-5xl">Choisir par marque.</h1>
          <p className="mt-3 max-w-[62ch] text-steel lg:text-lg">Les marques présentes dans notre catalogue en ligne. Pour une autre marque, envoyez-nous la référence recherchée.</p>
        </div>
      </section>
      <section className="cadre py-8 lg:py-12">
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4">
          {brands.map(brand => (
            <li key={brand.id} className="grid">
              <Link href={"/marques/" + brand.slug} className="flex min-h-[88px] lg:min-h-[112px] flex-col justify-end rounded-2xl border border-line bg-white p-4 transition-colors hover:border-blue sm:p-5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {brand.logo && <img src={brand.logo} alt="" loading="lazy" className="mb-auto h-9 w-auto max-w-[70%] self-start object-contain object-left" />}
                <span className="titre mt-3 text-lg">{brand.name}</span>
                <span className="text-[13px] text-steel">{brand.count} produit{brand.count > 1 ? "s" : ""}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <QuoteBand />
    </>
  )
}
