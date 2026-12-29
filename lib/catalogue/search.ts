import { address, RESERVED } from "./address"
import { ATTRIBUTES, labelFor, PLANS, rank, splitValues } from "./specs"
import type { Catalogue, Entry, ProductSummary } from "./store"
import { searchable } from "./text"

export const PAGE_SIZE = 24
export const SORTS = { selection: "Notre sélection", nom: "Nom, de A à Z", "prix-croissant": "Prix croissant", "prix-decroissant": "Prix décroissant" } as const
export type Sort = keyof typeof SORTS

export type Filters = {
  q: string; brands: string[]
  /** Valeurs choisies pour chaque caractéristique : { ram: ["16-go", "32-go"] }. */
  specs: Record<string, string[]>
  min: number | null; max: number | null; promo: boolean; rento: boolean; sort: Sort; page: number
}
type Params = Record<string, string | string[] | undefined>

// ---- Caractéristiques filtrables --------------------------------------------

/** Une caractéristique et ses valeurs dans tout le catalogue : { "16-go": "16 Go" }. */
export type Facet = { id: string; param: string; name: string; order: number; categories: string[] | null; labels: Map<string, string> }
type AttributeRow = { id: string; name: string; slug: string; is_filterable: boolean | null; sort_order: number | null; categories: unknown }

/** « 15,6 pouces » devient « 15-6-pouces ». Deux écritures d’une même valeur se rejoignent. */
export const valueSlug = (value: string) => searchable(value.replaceAll("+", " plus ")).replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80)

/**
 * Les caractéristiques connues du code, complétées par celles de la table attributes. Une fois la migration 009
 * passée, l’administration décide du nom, des catégories et de la présence de chacune dans les filtres.
 */
export function facetsFrom(rows: AttributeRow[] = []): Facet[] {
  const byId = new Map(rows.map(row => [row.id, row]))
  const registered = byId.has("attr-product-type")
  const categoriesOf = (row?: AttributeRow) => (Array.isArray(row?.categories) ? row.categories.filter(id => typeof id === "string") : [])
  const known = ATTRIBUTES.filter(item => byId.get(item.id)?.is_filterable !== false).map((item, order): Facet => {
    const row = registered ? byId.get(item.id) : undefined
    return { id: item.id, param: item.param, name: row?.name ?? item.name, order, categories: row ? categoriesOf(row) : null, labels: new Map() }
  })
  const taken = new Set([...RESERVED, ...ATTRIBUTES.map(item => item.param)])
  const added = rows.filter(row => row.is_filterable !== false && !ATTRIBUTES.some(item => item.id === row.id) && !taken.has(row.slug) && /^[a-z0-9-]+$/.test(row.slug))
    .map((row): Facet => ({ id: row.id, param: row.slug, name: row.name, order: 100 + Number(row.sort_order ?? 0), categories: categoriesOf(row), labels: new Map() }))
  return [...known, ...added]
}

/** Valeurs d’un produit pour chaque caractéristique ; complète au passage la liste des valeurs du catalogue. */
export function indexSpecs(facets: Facet[], specs: { id: string; value: string }[]): Record<string, string[]> {
  const byId = new Map(facets.map(facet => [facet.id, facet]))
  return Object.fromEntries(specs.flatMap(({ id, value }) => {
    const facet = byId.get(id)
    if (!facet) return []
    const slugs = splitValues(value).flatMap(label => {
      const slug = valueSlug(label)
      if (slug && !facet.labels.has(slug)) facet.labels.set(slug, label)
      return slug || []
    })
    return [[facet.param, slugs]]
  }))
}

/** Sans catégorie, seul le type de produit garde un sens d’une famille à l’autre. */
const GENERAL = ["attr-product-type"]

/** Caractéristiques proposées dans une catégorie, dans l’ordre défini pour elle. */
export function offered(facets: Facet[], category: string | null): Facet[] {
  const plan: string[] = category ? PLANS[category] ?? GENERAL : GENERAL
  const place = (facet: Facet) => { const index = plan.indexOf(facet.id); return index < 0 ? 100 + facet.order : index }
  return facets.filter(facet => !category || facet.categories === null ? plan.includes(facet.id) : facet.categories.length === 0 || facet.categories.includes(category))
    .sort((a, b) => place(a) - place(b))
}

// ---- Adresse ----------------------------------------------------------------

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? ""
const amount = (value: string) => {
  const number = Number(value.replace(",", "."))
  return value.trim() !== "" && Number.isFinite(number) && number >= 0 ? Math.min(number, 9_999_999) : null
}
/** « a,b » ou, sans JavaScript, le paramètre répété. */
const several = (value: string | string[] | undefined) =>
  [...new Set([value ?? []].flat().join(",").split(",").map(item => item.trim()).filter(item => /^[\w-]{1,100}$/.test(item)))].slice(0, 40)

/** Lit l’adresse de la page. « search » et « filter=promotions » viennent des anciens liens. */
export function readFilters(params: Params, facets: { param: string }[] = [...ATTRIBUTES]): Filters {
  const sort = one(params.tri)
  return {
    q: (one(params.q) || one(params.search)).trim().slice(0, 100),
    brands: several(params.marque),
    specs: Object.fromEntries(facets.map(({ param }) => [param, several(params[param])] as const).filter(([, values]) => values.length)),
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
  return address([
    ["q", f.q], ["marque", f.brands.join(",")], ...Object.entries(f.specs).map(([param, values]): [string, string] => [param, values.join(",")]),
    ["min", String(f.min ?? "")], ["max", String(f.max ?? "")], ["promo", f.promo ? "1" : ""], ["location", f.rento ? "1" : ""],
    ["tri", f.sort], ["page", f.page > 1 ? String(f.page) : ""],
  ])
}

export const isFiltered = (f: Filters) =>
  Boolean(f.q || f.brands.length || f.promo || f.rento || f.min !== null || f.max !== null || Object.values(f.specs).some(values => values.length))

/**
 * Référencement d’une liste. Une liste filtrée ou triée n’est jamais indexée : les combinaisons sont sans fin.
 * Les autres pages ont une seule adresse, sans paramètre inconnu ni numéro de page inexistant.
 */
export function indexing(url: string, { filters, page, total }: Pick<Result, "filters" | "page" | "total">) {
  return total === 0 || isFiltered(filters) || filters.sort !== "selection"
    ? { robots: { index: false, follow: true } }
    : { alternates: { canonical: url + (page > 1 ? "?page=" + page : "") } }
}

// ---- Recherche --------------------------------------------------------------

/**
 * Ordre de « Notre sélection » : dans chaque catégorie, les produits sans photo passent après les autres.
 * Les catégories, les produits mis en avant et l’ordre des noms ne bougent pas.
 */
export function photosFirst(entries: Entry[]): Entry[] {
  const places = new Map<string, number>()
  const place = ({ detail }: Entry) => {
    const group = `${detail.featured} ${detail.category?.slug ?? ""}`
    if (!places.has(group)) places.set(group, places.size)
    return places.get(group)!
  }
  entries.forEach(place)
  return [...entries].sort((a, b) => place(a) - place(b) || Number(!a.detail.image) - Number(!b.detail.image))
}

export type FilterValue = { slug: string; label: string; count: number; selected: boolean }
export type FilterGroup = { id: string; param: string; name: string; values: FilterValue[] }
export type Result = ReturnType<typeof searchCatalogue>

const without = (list: string[], item: string) => list.filter(other => other !== item)

export function searchCatalogue(catalogue: Catalogue, asked: Filters, scope: { category?: string; brand?: string } = {}) {
  const inScope = catalogue.entries.filter(({ detail }) =>
    (!scope.category || detail.category?.slug === scope.category) && (!scope.brand || detail.brand?.slug === scope.brand))

  // La marque se filtre comme une caractéristique, juste après le type de produit quand il vient en premier.
  const brandNames = new Map(catalogue.entries.flatMap(({ detail }) => (detail.brand ? [[detail.brand.slug, detail.brand.name]] : [])))
  const categoryId = scope.category ? catalogue.categories.find(item => item.slug === scope.category)?.id ?? scope.category : null
  const facets = offered(catalogue.facets, categoryId)
  type Group = { id: string; param: string; name: string; labels: Map<string, string>; chosen: string[]; of: (entry: Entry) => string[] }
  const groups: Group[] = facets.map(facet => ({
    id: facet.id, param: facet.param, name: labelFor(facet.id, categoryId, facet.name), labels: facet.labels,
    // Une valeur inconnue est ignorée ; une valeur connue mais absente de la catégorie donne zéro résultat.
    chosen: sortSlugs(facet.id, (asked.specs[facet.param] ?? []).filter(slug => facet.labels.has(slug)), facet.labels),
    of: entry => entry.facets[facet.param] ?? [],
  }))
  if (!scope.brand) groups.splice(groups[0]?.id === "attr-product-type" ? 1 : 0, 0, {
    id: "brand", param: "marque", name: "Marque", labels: brandNames, chosen: asked.brands.filter(slug => brandNames.has(slug)).sort(),
    of: ({ detail }) => (detail.brand ? [detail.brand.slug] : []),
  })

  const filters: Filters = {
    ...asked, brands: groups.find(group => group.id === "brand")?.chosen ?? [],
    specs: Object.fromEntries(groups.filter(group => group.id !== "brand" && group.chosen.length).map(group => [group.param, group.chosen])),
  }
  const terms = searchable(filters.q).split(" ").filter(Boolean)
  const found = inScope.filter(({ detail, index }) =>
    terms.every(term => index.includes(term)) &&
    (filters.min === null || detail.price >= filters.min) &&
    (filters.max === null || detail.price <= filters.max))

  // Le nombre affiché à côté d’une valeur tient compte de tous les autres filtres, pas de ceux de son propre groupe.
  const counts = groups.map(() => new Map<string, number>())
  const matches: Entry[] = []
  const perCategory = new Map<string, number>()
  let promotions = 0, rentable = 0
  for (const entry of found) {
    const { detail } = entry
    const promo = detail.compareAt !== null
    const failed = groups.flatMap((group, index) => (group.chosen.length && !group.of(entry).some(slug => group.chosen.includes(slug)) ? index : []))
    const promoOk = !filters.promo || promo, rentoOk = !filters.rento || detail.rentable
    if (!failed.length) {
      if (promo && rentoOk) promotions++
      if (detail.rentable && promoOk) rentable++
    }
    if (!promoOk || !rentoOk || failed.length > 1) continue
    if (!failed.length) {
      matches.push(entry)
      if (detail.category) perCategory.set(detail.category.slug, (perCategory.get(detail.category.slug) ?? 0) + 1)
    }
    for (const [index, group] of groups.entries()) {
      if (failed.length && failed[0] !== index) continue
      for (const slug of group.of(entry)) counts[index].set(slug, (counts[index].get(slug) ?? 0) + 1)
    }
  }

  const panel = groups.map((group, index): FilterGroup => {
    // L’ordre vient du catalogue entier : il ne change pas quand on coche une case.
    const all = new Map<string, number>()
    for (const entry of inScope) for (const slug of group.of(entry)) all.set(slug, (all.get(slug) ?? 0) + 1)
    const slugs = [...group.labels.keys()].filter(slug => counts[index].has(slug) || group.chosen.includes(slug))
    return {
      id: group.id, param: group.param, name: group.name,
      values: sortSlugs(group.id, slugs, group.labels, all)
        .map(slug => ({ slug, label: group.labels.get(slug)!, count: counts[index].get(slug) ?? 0, selected: group.chosen.includes(slug) })),
    }
  }).filter(group => group.values.length > 1 || group.values.some(value => value.selected))

  const products = matches.map(entry => entry.detail)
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
    filters: { ...filters, page },
    total: products.length, pages, page,
    products: products.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    groups: panel, perCategory, promotions, rentable,
  }
}

/** Ordre logique (8 Go, 16 Go, 1 To), sinon les valeurs les plus courantes d’abord. */
function sortSlugs(id: string, slugs: string[], labels: Map<string, string>, counts?: Map<string, number>) {
  const position = (slug: string) => rank(id, labels.get(slug) ?? slug) ?? Infinity
  return slugs.map(slug => ({ slug, at: position(slug) })).sort((a, b) => {
    if (a.at !== b.at) return a.at - b.at
    // Les cartes graphiques se cherchent par leur nom, pas par leur fréquence dans le catalogue.
    return (id === "attr-gpu" ? 0 : (counts?.get(b.slug) ?? 0) - (counts?.get(a.slug) ?? 0)) || (labels.get(a.slug) ?? "").localeCompare(labels.get(b.slug) ?? "", "fr", { numeric: true })
  }).map(({ slug }) => slug)
}

// ---- Filtres actifs ---------------------------------------------------------

const dirhams = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 })

/** Un filtre actif et l’adresse de la liste sans lui. */
export function activeFilters({ filters, groups }: Pick<Result, "filters" | "groups">): { key: string; name: string; label: string; query: string }[] {
  const { q, min, max, promo, rento } = filters
  const price = min !== null && max !== null ? `de ${dirhams.format(min)} à ${dirhams.format(max)} DH` : min !== null ? `à partir de ${dirhams.format(min)} DH` : `jusqu’à ${dirhams.format(max ?? 0)} DH`
  return [
    ...(q ? [{ key: "q", name: "Recherche", label: `« ${q} »`, query: toQuery(filters, { q: "" }) }] : []),
    ...groups.flatMap(group => group.values.filter(value => value.selected).map(value => ({
      key: group.param + value.slug, name: group.name, label: value.label,
      query: toQuery(filters, group.id === "brand" ? { brands: without(filters.brands, value.slug) }
        : { specs: { ...filters.specs, [group.param]: without(filters.specs[group.param] ?? [], value.slug) } }),
    }))),
    ...(min !== null || max !== null ? [{ key: "prix", name: "Prix HT", label: price, query: toQuery(filters, { min: null, max: null }) }] : []),
    ...(promo ? [{ key: "promo", name: "Offre", label: "En promotion", query: toQuery(filters, { promo: false }) }] : []),
    ...(rento ? [{ key: "rento", name: "Offre", label: "Aussi en location Rento", query: toQuery(filters, { rento: false }) }] : []),
  ]
}
