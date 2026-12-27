import type { Catalogue, ProductSummary } from "./store"
import { searchable } from "./text"

export const PAGE_SIZE = 24
export const SORTS = { selection: "Notre sélection", nom: "Nom, de A à Z", "prix-croissant": "Prix croissant", "prix-decroissant": "Prix décroissant" } as const
export type Sort = keyof typeof SORTS

export type Filters = { q: string; brand: string; min: number | null; max: number | null; promo: boolean; rento: boolean; sort: Sort; page: number }
type Params = Record<string, string | string[] | undefined>

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? ""
const amount = (value: string) => {
  const number = Number(value.replace(",", "."))
  return value.trim() !== "" && Number.isFinite(number) && number >= 0 ? Math.min(number, 9_999_999) : null
}

/** Lit l’adresse de la page. « search » et « filter=promotions » viennent des anciens liens. */
export function readFilters(params: Params): Filters {
  const sort = one(params.tri)
  return {
    q: (one(params.q) || one(params.search)).trim().slice(0, 100),
    brand: one(params.marque).slice(0, 100),
    min: amount(one(params.min)),
    max: amount(one(params.max)),
    promo: one(params.promo) === "1" || one(params.filter) === "promotions",
    rento: one(params.location) === "1",
    sort: Object.hasOwn(SORTS, sort) ? sort as Sort : "selection",
    page: Math.max(1, Math.min(9999, Math.trunc(Number(one(params.page))) || 1)),
  }
}

export function toQuery(filters: Filters, changes: Partial<Filters> = {}): string {
  const f = { ...filters, page: 1, ...changes }
  const query = new URLSearchParams()
  if (f.q) query.set("q", f.q)
  if (f.brand) query.set("marque", f.brand)
  if (f.min !== null) query.set("min", String(f.min))
  if (f.max !== null) query.set("max", String(f.max))
  if (f.promo) query.set("promo", "1")
  if (f.rento) query.set("location", "1")
  if (f.sort !== "selection") query.set("tri", f.sort)
  if (f.page > 1) query.set("page", String(f.page))
  const text = query.toString()
  return text ? "?" + text : ""
}

export const isFiltered = (f: Filters) => Boolean(f.q || f.brand || f.promo || f.rento || f.min !== null || f.max !== null)

export function searchCatalogue(catalogue: Catalogue, filters: Filters, scope: { category?: string; brand?: string } = {}) {
  const terms = searchable(filters.q).split(" ").filter(Boolean)
  const inScope = catalogue.entries.filter(({ detail }) =>
    (!scope.category || detail.category?.slug === scope.category) && (!scope.brand || detail.brand?.slug === scope.brand))

  const matches = inScope.filter(({ detail, index }) =>
    terms.every(term => index.includes(term)) &&
    (!filters.promo || detail.compareAt !== null) &&
    (!filters.rento || detail.rentable) &&
    (filters.min === null || detail.price >= filters.min) &&
    (filters.max === null || detail.price <= filters.max))

  // Le nombre par marque tient compte des autres filtres, pas de la marque choisie.
  const brands = new Map<string, { name: string; slug: string; count: number }>()
  for (const { detail } of matches) {
    if (!detail.brand) continue
    const brand = brands.get(detail.brand.slug)
    if (brand) brand.count++
    else brands.set(detail.brand.slug, { ...detail.brand, count: 1 })
  }

  const products = matches.filter(({ detail }) => !filters.brand || detail.brand?.slug === filters.brand).map(entry => entry.detail)
  const byName = (a: ProductSummary, b: ProductSummary) => a.name.localeCompare(b.name, "fr", { numeric: true })
  if (filters.sort === "nom") products.sort(byName)
  if (filters.sort === "prix-croissant") products.sort((a, b) => a.price - b.price || byName(a, b))
  if (filters.sort === "prix-decroissant") products.sort((a, b) => b.price - a.price || byName(a, b))
  if (filters.sort === "selection" && terms.length) {
    // Un produit dont le nom contient les mots cherchés passe avant une simple mention dans sa fiche.
    const score = (p: ProductSummary) => { const name = searchable(p.name); return terms.every(term => name.includes(term)) ? 0 : 1 }
    products.sort((a, b) => score(a) - score(b))
  }

  const pages = Math.max(1, Math.ceil(products.length / PAGE_SIZE))
  const page = Math.min(filters.page, pages)
  return {
    total: products.length, pages, page,
    products: products.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    brands: [...brands.values()].sort((a, b) => a.name.localeCompare(b.name, "fr")),
    hasPromotions: inScope.some(({ detail }) => detail.compareAt !== null),
    rentable: inScope.filter(({ detail }) => detail.rentable).length,
  }
}
