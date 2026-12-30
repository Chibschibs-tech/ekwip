import type { CSSProperties } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Hero } from "@/components/shop/hero"
import { Listing, QuoteBand } from "@/components/shop/listing"
import { Departments } from "@/components/shop/departments"
import { PageHead } from "@/components/shop/page-head"
import { ProductCard } from "@/components/shop/product-card"
import { Unavailable } from "@/components/shop/unavailable"
import { CategoryIcon } from "@/components/shop/visual"
import { WhatsAppFloat } from "@/components/shop/whatsapp"
import { shopBanners, type PublicBanner } from "@/lib/admin/taxonomy"
import { ALL_PRODUCTS } from "@/lib/catalogue/address"
import { indexing, isFiltered, readFilters, searchCatalogue, toQuery } from "@/lib/catalogue/search"
import { getCatalogue, toSummary, type Catalogue } from "@/lib/catalogue/store"
import { railsFrom, slidesFrom, type Rail } from "@/lib/catalogue/storefront"
import { formatPrice, FREE_SHIPPING_FROM } from "@/lib/commerce"
import { jsonLd, site } from "@/lib/site"

type Params = Record<string, string | string[] | undefined>
type Props = { searchParams: Promise<Params> }

const title = "Boutique : matériel informatique professionnel au Maroc"
const description = "Ordinateurs, imprimantes, écrans, réseau, serveurs et accessoires pour les entreprises au Maroc. Prix HT et TTC, commande en ligne ou devis."

/** « /boutique » présente la boutique. Une recherche, un filtre, une page ou « voir=tout » affiche la liste. */
function read(catalogue: Catalogue, params: Params) {
  const result = searchCatalogue(catalogue, readFilters(params, catalogue.facets))
  const landing = params.voir !== "tout" && toQuery(result.filters) === "" && result.page === 1
  return { result, landing }
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams
  const catalogue = await getCatalogue().catch(() => null)
  if (!catalogue) return { title, description, robots: { index: false } }
  const { result, landing } = read(catalogue, params)
  const list = "Tous les produits de la boutique" + (result.page > 1 ? `, page ${result.page}` : "")
  const seo = indexing(site.origin + "/boutique", result)
  return {
    title: landing ? title : list, description,
    ...("alternates" in seo && !landing && result.page === 1 ? { alternates: { canonical: site.origin + ALL_PRODUCTS } } : seo),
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

  const { result, landing } = read(catalogue, params)
  if (landing) return <Storefront catalogue={catalogue} banners={banners} />

  const { q } = result.filters
  return (
    <>
      <Departments categories={catalogue.categories} />
      <PageHead crumbs={[{ name: "Boutique", href: "/boutique" }, { name: q ? "Recherche" : "Tous les produits", href: ALL_PRODUCTS }]}
        title={q ? `Résultats pour « ${q} »` : isFiltered(result.filters) ? "Produits filtrés" : "Tous les produits"} />
      <Listing path="/boutique" result={result} categories={catalogue.categories.filter(category => category.count > 0)} />
      <QuoteBand />
      <WhatsAppFloat />
    </>
  )
}

function Storefront({ catalogue, banners }: { catalogue: Catalogue; banners: PublicBanner[] }) {
  const categories = catalogue.categories.filter(category => category.count > 0)
  const brands = catalogue.brands.filter(brand => brand.count > 0).sort((a, b) => b.count - a.count).slice(0, 8)
  const [first, ...others] = railsFrom(catalogue)
  const rest = (columns: number) => columns - (categories.length % columns)
  const facts = ["Prix HT et TTC affichés", `Livraison offerte dès ${formatPrice(FREE_SHIPPING_FROM).replace(/,00/, "")} HT`, "Règlement à la livraison ou par virement", "Disponibilité confirmée avant l’expédition"]
  return (
    <>
      <h1 className="sr-only">Boutique Ekwip, matériel informatique professionnel</h1>
      <Hero slides={slidesFrom(banners, catalogue, { rentalName: "Rento" })} />

      <section aria-label="Commander chez Ekwip" className="cadre">
        <ul className="grid grid-cols-2 gap-x-6 gap-y-2.5 py-5 text-[14px] leading-snug text-steel lg:flex lg:justify-between lg:py-6 lg:text-[15px]">
          {facts.map(fact => <li key={fact}>{fact}</li>)}
        </ul>
      </section>

      <section aria-labelledby="familles" className="cadre pt-3 lg:pt-5">
        <h2 id="familles" className="text-2xl lg:text-[30px]">Choisir une famille</h2>
        {/* Une grille d’index : les filets séparent, il n’y a pas de carte. */}
        <ul className="mt-5 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4 lg:mt-6 lg:grid-cols-7">
          {categories.map(category => (
            <li key={category.id} className="grid">
              <Link href={"/boutique/" + category.slug} className="group flex min-h-[108px] min-w-0 flex-col bg-white p-2.5 transition-colors hover:bg-mist sm:p-4 lg:min-h-[138px]">
                <CategoryIcon category={category.name} className="h-8 w-8 text-blue lg:h-9 lg:w-9" />
                <span className="titre mt-auto block hyphens-auto break-words text-[13px] group-hover:text-blue sm:text-[15px] lg:text-base">{category.name}</span>
                <span className="mt-0.5 text-[13px] text-steel">{category.count}<span className="max-sm:sr-only"> produit{category.count > 1 ? "s" : ""}</span></span>
              </Link>
            </li>
          ))}
          {/* La dernière case prend la place restante : la grille finit toujours droite. */}
          <li className="grid [grid-column:span_var(--petit)] sm:[grid-column:span_var(--moyen)] lg:[grid-column:span_var(--grand)]"
            style={{ "--petit": rest(3), "--moyen": rest(4), "--grand": rest(7) } as CSSProperties}>
            <Link href={ALL_PRODUCTS} className="flex min-h-[108px] flex-col bg-navy p-2.5 text-white transition-colors hover:bg-[#205b8e] sm:p-4 lg:min-h-[138px]">
              <span className="titre mt-auto block text-[13px] sm:text-[15px] lg:text-base">Tous les produits</span>
              <span className="mt-0.5 text-[13px] text-[#c2d6e8]">{catalogue.entries.length}<span className="max-sm:sr-only"> produits</span></span>
            </Link>
          </li>
        </ul>
      </section>

      {first && <ProductRail rail={first} />}

      {brands.length > 3 && (
        <section aria-labelledby="marques" className="mt-12 border-y border-line bg-mist lg:mt-16">
          <div className="cadre py-7 lg:py-9">
            <div className="flex items-baseline justify-between gap-4"><h2 id="marques" className="text-2xl lg:text-[30px]">Choisir une marque</h2><Link href="/marques" className="lien shrink-0 text-[15px]">Voir toutes les marques</Link></div>
            <ul className="mt-4 grid grid-cols-2 gap-x-6 sm:grid-cols-4 lg:mt-5 lg:grid-cols-8">
              {brands.map(brand => (
                <li key={brand.id}>
                  <Link href={"/marques/" + brand.slug} className="group flex min-h-[64px] flex-col justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {brand.logo ? <img src={brand.logo} alt={brand.name} loading="lazy" className="h-8 w-auto max-w-full self-start object-contain object-left" />
                      : <span className="titre text-[21px] text-navy group-hover:text-blue">{brandName(brand.name)}</span>}
                    <span className="text-[13px] text-steel">{brand.count} produit{brand.count > 1 ? "s" : ""}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {others.map(rail => <ProductRail key={rail.id} rail={rail} />)}

      <p className="cadre py-12 text-center lg:py-16"><Link href={ALL_PRODUCTS} className="bouton bouton-contour px-7">Voir les {catalogue.entries.length} produits</Link></p>
      <QuoteBand />
      <WhatsAppFloat />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@type": "BreadcrumbList", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: site.origin }, { "@type": "ListItem", position: 2, name: "Boutique", item: site.origin + "/boutique" }] }) }} />
    </>
  )
}

/** Le fichier importé écrit certaines marques en capitales. Les sigles (HP, ASUS, AOC…) les gardent. */
const brandName = (name: string) => (/^[A-Z][A-Z-]{4,}$/.test(name) && !name.includes("-") ? name[0] + name.slice(1).toLowerCase() : name)

function ProductRail({ rail }: { rail: Rail }) {
  return (
    <section aria-labelledby={"rangee-" + rail.id} className="cadre pt-11 lg:pt-14">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id={"rangee-" + rail.id} className="text-2xl lg:text-[30px]">{rail.title}</h2>
        {rail.link && <Link href={rail.link} className="lien shrink-0 text-[15px]">{rail.more}</Link>}
      </div>
      <ul className="-mx-[5.25vw] mt-5 flex snap-x gap-3 overflow-x-auto scroll-px-[5.25vw] px-[5.25vw] pb-3 [scrollbar-width:thin] lg:mx-0 lg:mt-6 lg:grid lg:grid-cols-4 lg:gap-4 xl:grid-cols-5 lg:overflow-visible lg:px-0 lg:pb-0">
        {rail.products.map((product, index) => (
          <li key={product.id} className={"grid w-[232px] shrink-0 snap-start lg:w-auto " + (index === 4 ? "lg:max-xl:hidden" : "")}><ProductCard tile product={toSummary(product)} heading="h3" /></li>
        ))}
      </ul>
    </section>
  )
}
