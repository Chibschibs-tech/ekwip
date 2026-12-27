import type { Metadata } from "next"
import Link from "next/link"
import { Breadcrumb } from "@/components/shop/breadcrumb"
import { FilterForm } from "@/components/shop/filter-form"
import { Listing, QuoteBand, SearchRow } from "@/components/shop/listing"
import { Unavailable } from "@/components/shop/unavailable"
import { CategoryIcon } from "@/components/shop/visual"
import { WhatsAppFloat } from "@/components/shop/whatsapp"
import { shopBanners, type PublicBanner } from "@/lib/admin/taxonomy"
import { indexing, readFilters, searchCatalogue, toQuery } from "@/lib/catalogue/search"
import { getCatalogue } from "@/lib/catalogue/store"
import { site } from "@/lib/site"

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const title = "Boutique : matériel informatique professionnel au Maroc"
const description = "Ordinateurs, imprimantes, écrans, réseau, serveurs et accessoires pour les entreprises au Maroc. Prix HT et TTC, commande en ligne ou devis."

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams
  const catalogue = await getCatalogue().catch(() => null)
  if (!catalogue) return { title, description, robots: { index: false } }
  const result = searchCatalogue(catalogue, readFilters(params, catalogue.facets))
  return {
    title: title + (result.page > 1 ? `, page ${result.page}` : ""), description,
    ...indexing(site.origin + "/boutique", result),
    openGraph: { type: "website", locale: "fr_MA", siteName: "Ekwip", url: site.origin + "/boutique", title, description, images: [site.shopImage] },
  }
}

export default async function BoutiquePage({ searchParams }: Props) {
  // À lire avant la base : elle est absente à la compilation, et la page deviendrait statique.
  const params = await searchParams
  const [catalogue, banners] = await Promise.all([
    getCatalogue().catch(error => { console.error("Ekwip: catalogue", error); return null }),
    shopBanners().catch(() => [] as PublicBanner[]),
  ])
  if (!catalogue) return <Unavailable />

  const categories = catalogue.categories.filter(category => category.count > 0)
  const result = searchCatalogue(catalogue, readFilters(params, catalogue.facets))
  const landing = toQuery(result.filters) === "" && result.page === 1

  return (
    <>
      <section className="border-b border-line bg-[linear-gradient(108deg,#fbfcfe_8%,#f1f6fb_55%,#e1ecf6)]">
        <div className="cadre py-6 lg:py-9">
          <Breadcrumb items={[{ name: "Boutique", href: "/boutique" }]} />
          <h1 className="mt-5 text-[32px] lg:text-5xl">Le matériel de vos équipes.</h1>
          <p className="mt-3 max-w-[62ch] text-steel lg:text-lg">Commandez en ligne ou transformez votre panier en demande de devis. Nous confirmons la disponibilité et le délai avant toute expédition.</p>
          {landing && <div className="mt-6 max-w-2xl"><FilterForm action="/boutique" label="Rechercher dans la boutique"><SearchRow /></FilterForm></div>}
        </div>
      </section>

      {landing && (
        <>
          {banners.length > 0 && <Banners banners={banners} />}
          <section aria-labelledby="familles" className="cadre pt-8 lg:pt-12">
            <h2 id="familles" className="text-2xl">Parcourir par famille</h2>
            <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
              {categories.map(category => (
                <li key={category.id} className="grid">
                  <Link href={"/boutique/" + category.slug} className="flex items-center gap-3 rounded-2xl border border-line bg-[linear-gradient(115deg,#f0f5fa,#fbfcfe_64%)] p-3.5 transition-colors hover:border-blue sm:gap-4 sm:p-5">
                    <CategoryIcon category={category.name} className="h-8 w-8 shrink-0 text-blue sm:h-10 sm:w-10" />
                    <span className="min-w-0">
                      <span className="titre block text-[15px] sm:text-lg">{category.name}</span>
                      <span className="text-[13px] text-steel">{category.count} produit{category.count > 1 ? "s" : ""}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      <Listing path="/boutique" result={result} categories={categories} showTabs={!landing} showSearch={!landing} />
      <QuoteBand />
      <WhatsAppFloat />
    </>
  )
}

function Banners({ banners }: { banners: PublicBanner[] }) {
  return (
    <section aria-label="À la une" className="cadre pt-8">
      <ul className={`grid gap-4 ${banners.length > 1 ? "lg:grid-cols-2" : ""} ${banners.length > 2 ? "lg:[&>li:first-child]:row-span-2" : ""}`}>
        {banners.map(banner => {
          const content = (
            <>
              <picture>
                {banner.mobileImage && <source media="(max-width: 1023px)" srcSet={banner.mobileImage} />}
                <img src={banner.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
              </picture>
              <span className="absolute inset-0 bg-[linear-gradient(0deg,#0b2035d9,#0b203526_75%)]" />
              <span className="relative mt-auto block">
                <span className="titre block text-2xl lg:text-3xl">{banner.title}</span>
                {banner.description && <span className="mt-2 block max-w-[52ch] text-[15px]">{banner.description}</span>}
                {banner.link && <span className="mt-3 inline-block font-display font-bold underline underline-offset-4">{banner.buttonText || "Découvrir"}</span>}
              </span>
            </>
          )
          const box = "relative flex h-full min-h-[210px] overflow-hidden rounded-2xl bg-navy p-5 text-white lg:p-7"
          return <li key={banner.id} className="grid">{banner.link ? <Link href={banner.link} className={box}>{content}</Link> : <div className={box}>{content}</div>}</li>
        })}
      </ul>
    </section>
  )
}
