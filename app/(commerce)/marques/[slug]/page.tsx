import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Breadcrumb } from "@/components/shop/breadcrumb"
import { Listing, QuoteBand } from "@/components/shop/listing"
import { Unavailable } from "@/components/shop/unavailable"
import { WhatsAppFloat } from "@/components/shop/whatsapp"
import { indexing, readFilters, searchCatalogue } from "@/lib/catalogue/search"
import { getCatalogue } from "@/lib/catalogue/store"
import { site } from "@/lib/site"

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

async function find({ params }: Props) {
  const { slug } = await params
  const catalogue = await getCatalogue().catch(error => { console.error("Ekwip: catalogue", error); return null })
  if (!catalogue) return null
  const brand = catalogue.brands.find(item => item.slug === slug)
  if (!brand) notFound()
  const categories = [...new Set(catalogue.entries.filter(entry => entry.detail.brand?.slug === slug).map(entry => entry.detail.category?.name).filter(Boolean))]
  return { catalogue, brand, categories }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await find(props)
  if (!found) return { title: "Marques", robots: { index: false } }
  const { catalogue, brand, categories } = found
  const result = searchCatalogue(catalogue, readFilters(await props.searchParams, catalogue.facets), { brand: brand.slug })
  const url = site.origin + "/marques/" + brand.slug
  const title = `${brand.name} au Maroc : matériel professionnel`
  const description = `${brand.count} produit${brand.count > 1 ? "s" : ""} ${brand.name} pour les entreprises${categories.length ? " : " + categories.slice(0, 4).join(", ").toLowerCase() : ""}. Prix HT et TTC, commande ou devis chez Ekwip.`
  return {
    title: title + (result.page > 1 ? `, page ${result.page}` : ""), description,
    ...indexing(url, result),
    openGraph: { type: "website", locale: "fr_MA", siteName: "Ekwip", url, title, description, images: [site.shopImage] },
  }
}

export default async function BrandPage(props: Props) {
  const found = await find(props)
  if (!found) return <Unavailable />
  const { catalogue, brand } = found
  const result = searchCatalogue(catalogue, readFilters(await props.searchParams, catalogue.facets), { brand: brand.slug })
  const path = "/marques/" + brand.slug
  return (
    <>
      <section className="border-b border-line bg-[linear-gradient(108deg,#fbfcfe_8%,#f1f6fb_55%,#e1ecf6)]">
        <div className="cadre py-6 lg:py-9">
          <Breadcrumb items={[{ name: "Marques", href: "/marques" }, { name: brand.name, href: path }]} />
          <h1 className="mt-5 text-[32px] lg:text-5xl">{brand.name}</h1>
          <p className="mt-3 max-w-[62ch] text-steel lg:text-lg">Les produits {brand.name} de notre catalogue, à commander en ligne ou à regrouper dans un devis.</p>
        </div>
      </section>
      <Listing path={path} result={result} categories={catalogue.categories} brand={brand.slug} showTabs={false} />
      <QuoteBand />
      <WhatsAppFloat />
    </>
  )
}
