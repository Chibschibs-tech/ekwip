import type { Metadata } from "next"
import { notFound, permanentRedirect } from "next/navigation"
import { Breadcrumb } from "@/components/shop/breadcrumb"
import { Listing, QuoteBand } from "@/components/shop/listing"
import { Unavailable } from "@/components/shop/unavailable"
import { WhatsAppFloat } from "@/components/shop/whatsapp"
import { isFiltered, readFilters, searchCatalogue } from "@/lib/catalogue/search"
import { getCatalogue } from "@/lib/catalogue/store"
import { site } from "@/lib/site"

type Props = { params: Promise<{ category: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }

async function find({ params }: Props) {
  const { category: slug } = await params
  // Ancien lien du menu, qui affichait « Catégorie introuvable ».
  if (slug === "tous-les-produits") permanentRedirect("/boutique")
  const catalogue = await getCatalogue().catch(error => { console.error("Ekwip: catalogue", error); return null })
  if (!catalogue) return null
  const category = catalogue.categories.find(item => item.slug === slug)
  if (!category) notFound()
  return { catalogue, category }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const found = await find(props)
  if (!found) return { title: "Boutique", robots: { index: false } }
  const filters = readFilters(await props.searchParams)
  const { name, slug, description, count } = found.category
  const url = site.origin + "/boutique/" + slug
  const title = `${name} pour les entreprises au Maroc`
  const text = `${description ? description.replace(/\.?$/, ". ") : ""}${count} référence${count > 1 ? "s" : ""} avec prix HT et TTC, commande en ligne ou devis chez Ekwip à Casablanca.`
  return {
    title: title + (filters.page > 1 ? `, page ${filters.page}` : ""), description: text,
    alternates: { canonical: url + (filters.page > 1 ? "?page=" + filters.page : "") },
    robots: count === 0 || isFiltered(filters) || filters.sort !== "selection" ? { index: false, follow: true } : undefined,
    openGraph: { type: "website", locale: "fr_MA", siteName: "Ekwip", url, title, description: text, images: [site.shopImage] },
  }
}

export default async function CategoryPage(props: Props) {
  const found = await find(props)
  if (!found) return <Unavailable />
  const { catalogue, category } = found
  const filters = readFilters(await props.searchParams)
  const path = "/boutique/" + category.slug
  return (
    <>
      <section className="border-b border-line bg-[linear-gradient(108deg,#fbfcfe_8%,#f1f6fb_55%,#e1ecf6)]">
        <div className="cadre py-6 lg:py-9">
          <Breadcrumb items={[{ name: "Boutique", href: "/boutique" }, { name: category.name, href: path }]} />
          <h1 className="mt-5 text-[32px] lg:text-5xl">{category.name}</h1>
          {category.description && <p className="mt-3 max-w-[62ch] text-steel lg:text-lg">{category.description}</p>}
        </div>
      </section>
      <Listing path={path} filters={filters} result={searchCatalogue(catalogue, filters, { category: category.slug })}
        categories={catalogue.categories.filter(item => item.count > 0)} currentCategory={category.slug} />
      <QuoteBand />
      <WhatsAppFloat />
    </>
  )
}
