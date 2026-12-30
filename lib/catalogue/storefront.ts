import type { PublicBanner } from "../admin/taxonomy"
import { ALL_PRODUCTS } from "./address"
import type { Catalogue, ProductDetail, ProductSummary } from "./store"

export type Slide = {
  id: string; title: string; text: string | null
  link: string | null; action: string
  /** photo : pleine surface ; objet : visuel détouré ; produit : photo du catalogue et prix du jour. */
  kind: "photo" | "objet" | "produit"
  image: string | null; mobileImage: string | null
  /** Dernier jour de l’offre, en toutes lettres. */
  until: string | null
  product: Pick<ProductSummary, "name" | "price" | "compareAt" | "image" | "category" | "brand"> | null
}

export const MAX_SLIDES = 6
const MIN_SLIDES = 3
const PRODUCT = /^(?:https:\/\/(?:www\.)?ekwip\.ma)?\/boutique\/produit\/([^/?#]+)/
/** Produit désigné par le lien d’une slide, ou null. */
export const linkedProduct = (link: string | null) => {
  const slug = PRODUCT.exec(link ?? "")?.[1]
  try { return slug ? decodeURIComponent(slug) : null } catch { return null }
}

const day = (value: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Africa/Casablanca" }).format(new Date(value))

/**
 * Slides de l’accueil de la boutique : celles de l’administration d’abord, dans leur ordre. Tant qu’il y en a moins
 * de trois, celles d’origine complètent ; elles ne citent que des faits du catalogue, jamais une offre.
 */
export function slidesFrom(banners: PublicBanner[], catalogue: Pick<Catalogue, "entries" | "bySlug">, { rentalName }: { rentalName: string }): Slide[] {
  const own = banners.flatMap((banner): Slide[] => {
    const slug = linkedProduct(banner.link)
    const product = slug ? catalogue.bySlug.get(slug)?.detail ?? null : null
    // Un produit retiré de la vente ne reste pas à l’affiche. Sans visuel ni produit, il n’y a rien à montrer.
    if ((slug && !product) || (!product && !banner.image)) return []
    return [{
      id: banner.id, title: banner.title, text: banner.description, link: banner.link, action: banner.buttonText || (product ? "Voir le produit" : "Découvrir"),
      kind: banner.image ? "photo" : "produit", image: banner.image, mobileImage: banner.mobileImage,
      until: banner.endDate ? day(banner.endDate) : null,
      product: product && { name: product.name, price: product.price, compareAt: product.compareAt, image: product.image, category: product.category, brand: product.brand },
    }]
  }).slice(0, MAX_SLIDES)
  if (own.length >= MIN_SLIDES) return own

  const rentable = catalogue.entries.filter(entry => entry.detail.rentable).length
  const base = { mobileImage: null, until: null, product: null }
  const original: Slide[] = [
    { ...base, id: "materiel", kind: "photo", title: "Le matériel de vos équipes, au même endroit", image: "/vitrine/rento.webp", mobileImage: "/vitrine/rentopetit.webp",
      text: `${catalogue.entries.length} références, de l’ordinateur à l’onduleur. Commandez en ligne ou demandez un devis.`, link: ALL_PRODUCTS, action: "Voir tous les produits" },
    ...(rentable ? [{ ...base, id: "location", kind: "objet" as const, title: "Louez vos équipements au mois", image: "/vitrine/chevron.webp",
      text: `${rentalName} répartit votre budget informatique dans le temps. ${rentable} produits de la boutique sont aussi proposés en location.`, link: "/boutique?location=1", action: "Voir les produits à louer" }] : []),
    { ...base, id: "devis", kind: "objet", title: "Un parc complet à équiper, un seul devis", image: "/vitrine/process.webp",
      text: "Ajoutez vos produits à la liste et indiquez les quantités. Nous vérifions les références avant de vous répondre.", link: "/ma-liste-besoins", action: "Préparer ma liste" },
  ]
  return [...own, ...original.slice(0, MIN_SLIDES - own.length)]
}

const median = (numbers: number[]) => [...numbers].sort((a, b) => a - b)[Math.floor(numbers.length / 2)] ?? 0

/**
 * Quelques produits d’une famille, une marque après l’autre. Les vrais équipements passent avant les accessoires rangés
 * dans la même famille, puis les produits avec photo, puis les prix les plus courants. Un modèle n’apparaît qu’une fois,
 * sauf s’il en manque. Le choix est stable d’une visite à l’autre.
 */
export function varied(products: ProductDetail[], count: number): ProductDetail[] {
  const equipment = products.filter(product => product.rentable)
  const shown = (list: ProductDetail[]) => list.filter(product => product.image)
  // En vitrine, un article avec photo passe avant un article sans photo, quelle que soit sa marque.
  const pool = [shown(equipment), shown(products), equipment].find(list => list.length >= count) ?? products
  const usual = median(pool.map(product => product.price))
  const brands = new Map<string, ProductDetail[]>()
  for (const product of pool) {
    const brand = product.brand?.slug ?? ""
    brands.set(brand, [...brands.get(brand) ?? [], product])
  }
  const distance = (product: ProductDetail) => Math.abs(product.price - usual)
  const queues = [...brands.values()].sort((a, b) => b.length - a.length)
    .map(list => list.sort((a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image)) || distance(a) - distance(b) || a.id.localeCompare(b.id)))
  const chosen: ProductDetail[] = []
  const names = new Set<string>(), models = new Set<string>()
  const again: ProductDetail[] = []
  while (chosen.length < count && queues.some(queue => queue.length)) {
    for (const queue of queues) {
      const next = queue.shift()
      // Le fichier importé contient des doublons : un même nom n’apparaît qu’une fois.
      if (!next || chosen.length >= count || names.has(next.name)) continue
      names.add(next.name)
      const model = next.name.split(",")[0]
      if (models.has(model)) again.push(next)
      else { models.add(model); chosen.push(next) }
    }
  }
  chosen.push(...again.slice(0, count - chosen.length))
  return chosen
}

export type Rail = { id: string; title: string; more: string; link: string; products: ProductDetail[] }
const RAIL = 5
/** Promotions et sélection quand elles existent, puis les trois premières familles dans l’ordre choisi dans l’administration. */
export function railsFrom(catalogue: Catalogue): Rail[] {
  const all = catalogue.entries.map(entry => entry.detail)
  const promotions = all.filter(product => product.compareAt !== null)
  const featured = all.filter(product => product.featured)
  return [
    ...(promotions.length ? [{ id: "promotions", title: "En promotion", more: promotions.length > RAIL ? `Voir les ${promotions.length} offres` : "Voir les offres", link: "/boutique?promo=1", products: varied(promotions, RAIL) }] : []),
    ...(featured.length >= 3 ? [{ id: "selection", title: "Notre sélection", more: "", link: "", products: featured.slice(0, RAIL) }] : []),
    ...catalogue.categories.filter(category => category.count >= RAIL).slice(0, 3).map(category => ({
      id: category.slug, title: category.name, more: `Voir les ${category.count} produits`, link: "/boutique/" + category.slug,
      products: varied(all.filter(product => product.category?.slug === category.slug), RAIL),
    })),
  ]
}
