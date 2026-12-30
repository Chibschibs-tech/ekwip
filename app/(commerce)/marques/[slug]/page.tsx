import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Departments } from "@/components/shop/departments"
import { PageHead } from "@/components/shop/page-head"
import { RangeLinks } from "@/components/shop/guide"
import { Listing, QuoteBand } from "@/components/shop/listing"
import { Unavailable } from "@/components/shop/unavailable"
import { WhatsAppFloat } from "@/components/shop/whatsapp"
import { openRanges } from "@/lib/catalogue/gammes"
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
  const title = `${brand.name} au Maroc : prix et modèles professionnels`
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
      <Departments categories={catalogue.categories} />
      <PageHead crumbs={[{ name: "Marques", href: "/marques" }, { name: brand.name, href: path }]} title={brand.name}
        text={`Les produits ${brand.name} de notre catalogue, à commander en ligne ou à regrouper dans un devis.`} />
      <RangeLinks ranges={openRanges({ entries: catalogue.entries.filter(entry => entry.detail.brand?.slug === brand.slug) })} />
      <Listing path={path} result={result} categories={catalogue.categories} brand={brand.slug} />
      <QuoteBand />
      <WhatsAppFloat />
    </>
  )
}
