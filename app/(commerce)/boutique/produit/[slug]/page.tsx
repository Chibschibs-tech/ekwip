import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ProductPurchase } from "@/components/shop/add-to-cart"
import { Breadcrumb } from "@/components/shop/breadcrumb"
import { Departments } from "@/components/shop/departments"
import { Gallery } from "@/components/shop/gallery"
import { cartItem, discount, ProductCard } from "@/components/shop/product-card"
import { RentoOffer } from "@/components/shop/rento-offer"
import { rangeAddress, rangeOf } from "@/lib/catalogue/gammes"
import { technicalSheet } from "@/lib/catalogue/sheet"
import { TechnicalSheet } from "@/components/shop/technical-sheet"
import { readPublishedSheet } from "@/lib/catalogue/fiche"
import { getCatalogue, toSummary, type ProductDetail } from "@/lib/catalogue/store"
import { formatPrice, FREE_SHIPPING_FROM, SHIPPING_FEE, withVat } from "@/lib/commerce"
import { jsonLd, organization, site, whatsapp } from "@/lib/site"

type Props = { params: Promise<{ slug: string }> }

// Page générée à la première visite, puis gardée cinq minutes. Une modification dans l’administration la renouvelle aussitôt.
export const revalidate = 300
export const generateStaticParams = () => []

async function find({ params }: Props) {
  const { slug } = await params
  const catalogue = await getCatalogue()
  const entry = catalogue.bySlug.get(decodeURIComponent(slug))
  if (!entry) notFound()
  return { catalogue, product: entry.detail }
}

const summaryOf = (p: ProductDetail) =>
  (p.highlights.length ? p.highlights.join(", ") : [...p.specs, ...p.paragraphs].slice(0, 3).join(", ")).slice(0, 110)

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { product } = await find(props)
  const url = site.origin + "/boutique/produit/" + product.slug
  // « prix … maroc » accompagne la plupart des recherches d’achat : ajouté quand le titre reste lisible en entier.
  const title = product.name.length > 62 ? product.name.slice(0, 60).replace(/\s+\S*$/, "") + "…" : product.name + (product.name.length <= 44 ? " : prix au Maroc" : "")
  const summary = summaryOf(product)
  const description = `${product.name.slice(0, 90)}${summary ? " : " + summary : ""}. ${formatPrice(product.price)} HT, commande en ligne ou devis chez Ekwip.`
  return {
    title, description, alternates: { canonical: url },
    openGraph: { type: "website", locale: "fr_MA", siteName: "Ekwip", url, title, description,
      images: product.image ? [new URL(product.image, site.origin).href] : [site.shopImage] },
  }
}

export default async function ProductPage(props: Props) {
  const { catalogue, product } = await find(props)
  const sheet = await readPublishedSheet(product.id)
  const url = site.origin + "/boutique/produit/" + product.slug
  const price = withVat(product.price)
  const reduction = discount(product)
  const range = rangeOf(product)
  const { facts, others } = technicalSheet(product.attributes, product.specs, product.highlights[0])
  const related = product.category
    ? catalogue.entries.map(entry => entry.detail)
        .filter(other => other.id !== product.id && other.category?.slug === product.category!.slug)
        .sort((a, b) => Math.abs(a.price - product.price) - Math.abs(b.price - product.price)).slice(0, 4)
    : []

  return (
    <>
      <Departments categories={catalogue.categories} current={product.category?.slug} />
      <div className="cadre py-5 lg:py-7">
        <Breadcrumb items={[{ name: "Boutique", href: "/boutique" },
          ...(product.category ? [{ name: product.category.name, href: "/boutique/" + product.category.slug }] : []),
          { name: product.name, href: "/boutique/produit/" + product.slug }]} />

        <div className="mt-6 grid gap-7 lg:grid-cols-[1.1fr_1fr] lg:gap-[5%]">
          <Gallery images={product.images} name={product.name} category={product.category?.name ?? null} />

          <div>
            <p className="text-[15px] text-steel">
              {product.brand && <><Link href={"/marques/" + product.brand.slug} className="lien">{product.brand.name}</Link> · </>}Réf. {product.sku}
              {range && <> · <Link href={rangeAddress(range)} className="lien">{range.name}</Link></>}
            </p>
            <h1 className="mt-2 text-[27px] sm:text-3xl lg:text-4xl">{product.name}</h1>
            {product.highlights.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2">
                {product.highlights.map(item => <li key={item} className="rounded-lg bg-mist px-3 py-1.5 text-[15px] text-[#39516a]">{item}</li>)}
              </ul>
            )}

            <div className="mt-6 border-t border-line pt-6">
              {product.compareAt && (
                <p className="text-steel"><span className="sr-only">Prix précédent : </span><s>{formatPrice(product.compareAt)} HT</s>
                  <span className="ml-2 rounded-md bg-navy px-2 py-0.5 font-display text-xs font-bold text-white">−{reduction} %</span></p>
              )}
              <p className="titre text-[34px] tabular-nums text-navy">{formatPrice(product.price)} <span className="font-sans text-lg font-normal text-steel">HT</span></p>
              <p className="tabular-nums text-steel">{formatPrice(price)} TTC, TVA 20 % comprise</p>
            </div>

            <div className="mt-6"><ProductPurchase product={cartItem(toSummary(product))} orderable={product.orderable} /></div>

            {product.rentable && <RentoOffer items={[{ name: product.name, sku: product.sku, quantity: 1 }]} className="mt-6" />}

            <dl className="mt-7 divide-y divide-line rounded-2xl border border-line text-[15px]">
              <div className="p-4"><dt className="titre">Disponibilité</dt><dd className="mt-0.5 text-steel">Nous confirmons le stock et le délai avant toute expédition.</dd></div>
              <div className="p-4"><dt className="titre">Livraison au Maroc</dt><dd className="mt-0.5 text-steel">{formatPrice(SHIPPING_FEE)}, offerte à partir de {formatPrice(FREE_SHIPPING_FROM)} HT.</dd></div>
              <div className="p-4"><dt className="titre">Une question, une quantité importante ?</dt>
                <dd className="mt-0.5"><a href={whatsapp(`Bonjour Ekwip, je m’intéresse à : ${product.name} (réf. ${product.sku}). ${url}`)} rel="noopener noreferrer" className="lien">Écrire sur WhatsApp</a>
                  <span className="text-steel"> ou </span><Link href="/contact?sujet=achat" className="lien">demander un devis</Link></dd></div>
            </dl>
          </div>
        </div>

        {(facts.length > 0 || others.length > 0 || product.paragraphs.length > 0 || sheet) && (
          <section aria-labelledby="fiche" className="mt-12 grid gap-5 border-t border-line pt-9 lg:mt-16 lg:grid-cols-[38%_1fr] lg:pt-12">
            <div>
              <h2 id="fiche" className="text-2xl lg:text-3xl">Fiche technique</h2>
              <p className="mt-2 max-w-[44ch] text-[15px] text-steel">Informations du fabricant. En cas de doute sur une compatibilité, demandez-nous avant de commander.</p>
            </div>
            <div>
              {product.paragraphs.map((text, index) => <p key={index} className="mb-4">{text}</p>)}
              {facts.length > 0 && (
                <dl className="divide-y divide-line border-y border-line">
                  {facts.map(fact => (
                    <div key={fact.id} className="grid gap-x-6 py-3 sm:grid-cols-[210px_1fr]">
                      <dt className="text-steel">{fact.name}</dt>
                      <dd className="[overflow-wrap:anywhere]"><b className="font-display">{fact.value}</b>{fact.detail && <span className="block text-[15px] text-steel">{fact.detail}</span>}</dd>
                    </div>
                  ))}
                </dl>
              )}
              {others.length > 0 && (
                <>
                  {facts.length > 0 && <h3 className="mt-8 text-lg">Autres informations</h3>}
                  <ul className={"text-[15px] " + (facts.length > 0 ? "mt-2 " : "") + (others.length > 5 ? "sm:columns-2 sm:gap-x-10" : "")}>
                    {others.map((line, index) => <li key={index} className="break-inside-avoid border-b border-line py-2.5 [overflow-wrap:anywhere]">{line}</li>)}
                  </ul>
                </>
              )}
              {sheet && <TechnicalSheet sheet={sheet} />}
            </div>
          </section>
        )}
      </div>

      {related.length > 0 && (
        <section aria-labelledby="proches" className="bg-mist">
          <div className="cadre py-10 lg:py-14">
            <h2 id="proches" className="text-2xl lg:text-3xl">Au même budget</h2>
            <ul className="mt-6 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-4 lg:gap-5">
              {related.map(item => <li key={item.id} className="grid"><ProductCard product={toSummary(item)} heading="h3" /></li>)}
            </ul>
          </div>
        </section>
      )}

      {/* La disponibilité n’est pas annoncée aux moteurs : elle est confirmée après la commande. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({
        "@type": "Product", name: product.name, sku: product.sku, url,
        ...(product.images.length ? { image: product.images.map(image => new URL(image, site.origin).href) } : {}),
        ...(product.brand ? { brand: { "@type": "Brand", name: product.brand.name } } : {}),
        ...(product.category ? { category: product.category.name } : {}),
        description: [...product.paragraphs, ...product.specs].join(", ").slice(0, 900) || product.name,
        offers: { "@type": "Offer", url, priceCurrency: "MAD", price: price.toFixed(2), itemCondition: "https://schema.org/NewCondition",
          priceSpecification: { "@type": "UnitPriceSpecification", price: price.toFixed(2), priceCurrency: "MAD", valueAddedTaxIncluded: true },
          seller: { "@id": organization["@id"] },
          // Même règle que le panier, pour un article. Le délai n’est pas annoncé : il est confirmé après la commande.
          shippingDetails: { "@type": "OfferShippingDetails", shippingDestination: { "@type": "DefinedRegion", addressCountry: "MA" },
            shippingRate: { "@type": "MonetaryAmount", value: product.price >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE, currency: "MAD" } } },
      }, organization) }} />
    </>
  )
}
