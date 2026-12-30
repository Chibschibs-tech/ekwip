import type { Metadata } from "next"
import { notFound, permanentRedirect } from "next/navigation"
import { Departments } from "@/components/shop/departments"
import { PageHead } from "@/components/shop/page-head"
import { Listing, QuoteBand } from "@/components/shop/listing"
import { Unavailable } from "@/components/shop/unavailable"
import { WhatsAppFloat } from "@/components/shop/whatsapp"
import { ALL_PRODUCTS } from "@/lib/catalogue/address"
import { indexing, readFilters, searchCatalogue } from "@/lib/catalogue/search"
import { getCatalogue } from "@/lib/catalogue/store"
import { site } from "@/lib/site"

/** Titres pour Google avec les mots les plus cherchés au Maroc : « pc portable », « data show »… (voir updates.md). */
const TITLES: Record<string, string> = {
  "ordinateurs-portables": "PC portable au Maroc : ordinateurs portables professionnels",
  "ordinateurs-de-bureau": "PC de bureau au Maroc : tour, mini PC et tout-en-un",
  "ecrans-moniteurs": "Écran PC et moniteur au Maroc",
  "encres-toners-papier": "Toner et cartouche d’encre au Maroc",
  "videoprojecteurs-television": "Data show et vidéoprojecteur au Maroc",
  onduleurs: "Onduleur au Maroc : protection électrique",
}

type Props = { params: Promise<{ category: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

async function find({ params }: Props) {
  const { category: slug } = await params
  // Ancien lien du menu, qui affichait « Catégorie introuvable ».
  if (slug === "tous-les-produits") permanentRedirect(ALL_PRODUCTS)
  const catalogue = await getCatalogue().catch(error => { console.error("Ekwip: catalogue", error); return null })
  if (!catalogue) return null
  const category = catalogue.categories.find(item => item.slug === slug)
  if (!category) notFound()
  return { catalogue, category }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await find(props)
  if (!found) return { title: "Boutique", robots: { index: false } }
  const { name, slug, description, count } = found.category
  const result = searchCatalogue(found.catalogue, readFilters(await props.searchParams, found.catalogue.facets), { category: slug })
  const url = site.origin + "/boutique/" + slug
  const title = (Object.hasOwn(TITLES, slug) && TITLES[slug]) || `${name} pour les entreprises au Maroc`
  const text = `${description ? description.replace(/\.?$/, ". ") : ""}${count} référence${count > 1 ? "s" : ""} avec prix HT et TTC, commande en ligne ou devis chez Ekwip à Casablanca.`
  return {
    title: title + (result.page > 1 ? `, page ${result.page}` : ""), description: text,
    ...indexing(url, result),
    openGraph: { type: "website", locale: "fr_MA", siteName: "Ekwip", url, title, description: text, images: [site.shopImage] },
  }
}

export default async function CategoryPage(props: Props) {
  const found = await find(props)
  if (!found) return <Unavailable />
  const { catalogue, category } = found
  const result = searchCatalogue(catalogue, readFilters(await props.searchParams, catalogue.facets), { category: category.slug })
  const path = "/boutique/" + category.slug
  return (
    <>
      <Departments categories={catalogue.categories} current={category.slug} />
      <PageHead crumbs={[{ name: "Boutique", href: "/boutique" }, { name: category.name, href: path }]} title={category.name} text={category.description} />
      <Listing path={path} result={result} currentCategory={category.slug} />
      <QuoteBand />
      <WhatsAppFloat />
    </>
  )
}
