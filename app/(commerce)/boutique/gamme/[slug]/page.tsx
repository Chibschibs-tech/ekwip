import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Departments } from "@/components/shop/departments"
import { BuyingGuide, RangeLinks } from "@/components/shop/guide"
import { Listing, QuoteBand } from "@/components/shop/listing"
import { PageHead } from "@/components/shop/page-head"
import { Unavailable } from "@/components/shop/unavailable"
import { WhatsAppFloat } from "@/components/shop/whatsapp"
import { findRange, inRange, MIN_PRODUCTS, openRanges, rangeAddress } from "@/lib/catalogue/gammes"
import { indexing, readFilters, searchCatalogue } from "@/lib/catalogue/search"
import { getCatalogue } from "@/lib/catalogue/store"
import { site } from "@/lib/site"

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

async function find({ params }: Props) {
  const range = findRange((await params).slug)
  if (!range) notFound()
  const catalogue = await getCatalogue().catch(error => { console.error("Ekwip: catalogue", error); return null })
  if (!catalogue) return null
  const own = inRange(catalogue, range)
  if (own.entries.length < MIN_PRODUCTS) notFound()
  return { range, catalogue, own, category: catalogue.categories.find(item => item.slug === range.category && item.count > 0) }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await find(props)
  if (!found) return { title: "Boutique", robots: { index: false } }
  const { range, own } = found
  const result = searchCatalogue(own, readFilters(await props.searchParams, own.facets))
  const url = site.origin + rangeAddress(range)
  const description = `${range.text} ${own.entries.length} modèles avec prix HT et TTC, commande en ligne ou devis chez Ekwip à Casablanca.`
  return {
    title: range.title + (result.page > 1 ? `, page ${result.page}` : ""), description,
    ...indexing(url, result),
    openGraph: { type: "website", locale: "fr_MA", siteName: "Ekwip", url, title: range.title, description, images: [site.shopImage] },
  }
}

export default async function RangePage(props: Props) {
  const found = await find(props)
  if (!found) return <Unavailable />
  const { range, catalogue, own, category } = found
  const result = searchCatalogue(own, readFilters(await props.searchParams, own.facets))
  const path = rangeAddress(range)
  return (
    <>
      <Departments categories={catalogue.categories} current={category?.slug} />
      <PageHead crumbs={[{ name: "Boutique", href: "/boutique" }, ...(category ? [{ name: category.name, href: "/boutique/" + category.slug }] : []), { name: range.name, href: path }]}
        title={range.name} text={range.text} />
      <Listing path={path} result={result} />
      <BuyingGuide name={range.name} one={range.one} tips={range.tips} prices={own.entries.map(entry => entry.detail.price)} />
      <div className="pt-2"><RangeLinks title="Autres gammes" ranges={openRanges(catalogue).filter(item => item.range.category === range.category && item.range !== range)} /></div>
      <QuoteBand />
      <WhatsAppFloat />
    </>
  )
}
