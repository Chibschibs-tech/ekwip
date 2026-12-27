import { ChevronLeft, ChevronRight, Search } from "lucide-react"
import Link from "next/link"
import { isFiltered, SORTS, toQuery, type Filters, type searchCatalogue } from "@/lib/catalogue/search"
import type { Category } from "@/lib/catalogue/store"
import { FilterForm } from "./filter-form"
import { FilterPanel } from "./filter-panel"
import { ProductCard } from "./product-card"

type Result = ReturnType<typeof searchCatalogue>

export function Listing({ path, filters, result, categories, currentCategory, showBrands = true, showSearch = true }: {
  path: string; filters: Filters; result: Result; categories?: Category[]; currentCategory?: string; showBrands?: boolean; showSearch?: boolean
}) {
  const { products, total, page, pages, brands, hasPromotions, rentable } = result
  const filtered = isFiltered(filters)
  // La marque choisie reste dans la liste même si les autres filtres n’en trouvent plus.
  const brandOptions = filters.brand && !brands.some(b => b.slug === filters.brand)
    ? [...brands, { name: filters.brand, slug: filters.brand, count: 0 }] : brands
  const advanced = filters.brand || filters.min !== null || filters.max !== null || filters.promo
  const rentoOnly = toQuery(filters, { rento: !filters.rento })

  return (
    <section aria-labelledby="resultats" className="cadre py-8 lg:py-12">
      {categories && categories.length > 0 && (
        <nav aria-label="Catégories" className="-mx-[5.25vw] mb-6 overflow-x-auto px-[5.25vw] pb-2 [scrollbar-width:thin] lg:mx-0 lg:px-0">
          <ul className="flex w-max gap-2 lg:w-auto lg:flex-wrap">
            {[{ name: "Tout", slug: "", count: 0 }, ...categories].map(category => (
              <li key={category.slug}>
                <Link href={category.slug ? "/boutique/" + category.slug : "/boutique"} aria-current={(currentCategory ?? "") === category.slug ? "page" : undefined}
                  className="block rounded-lg border border-line bg-white px-3.5 py-2.5 font-display text-sm font-bold text-navy transition-colors hover:border-blue aria-[current=page]:border-navy aria-[current=page]:bg-navy aria-[current=page]:text-white">
                  {category.name}{category.count > 0 && <span className="ml-1.5 font-sans text-xs font-normal opacity-75">{category.count}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <FilterForm action={path} key={path + toQuery(filters)}>
        {showSearch && <SearchRow value={filters.q} />}
        <FilterPanel initiallyOpen={Boolean(advanced)}>
            {showBrands && (
              <label className="etiquette mb-0">Marque
                <select name="marque" defaultValue={filters.brand} className="champ mt-1.5 font-sans font-normal">
                  <option value="">Toutes les marques</option>
                  {brandOptions.map(brand => <option key={brand.slug} value={brand.slug}>{brand.name} ({brand.count})</option>)}
                </select>
              </label>
            )}
            <label className="etiquette mb-0">Trier par
              <select name="tri" defaultValue={filters.sort} className="champ mt-1.5 font-sans font-normal">
                {Object.entries(SORTS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
              </select>
            </label>
            <fieldset>
              <legend className="etiquette">Prix HT, en DH</legend>
              <div className="flex items-center gap-2">
                <input type="number" name="min" min={0} step="any" inputMode="decimal" defaultValue={filters.min ?? ""} placeholder="Min." aria-label="Prix minimum" className="champ no-spin" />
                <span aria-hidden="true">–</span>
                <input type="number" name="max" min={0} step="any" inputMode="decimal" defaultValue={filters.max ?? ""} placeholder="Max." aria-label="Prix maximum" className="champ no-spin" />
              </div>
            </fieldset>
            <div className="flex flex-wrap items-end gap-3">
              {hasPromotions && (
                <label className="flex min-h-[46px] items-center gap-2 text-[15px]">
                  <input type="checkbox" name="promo" value="1" defaultChecked={filters.promo} className="h-5 w-5 accent-[#13385c]" /> En promotion
                </label>
              )}
              {filters.rento && <input type="hidden" name="location" value="1" />}
              <button type="submit" className="bouton bouton-contour min-h-[46px] py-2">Appliquer</button>
            </div>
        </FilterPanel>
      </FilterForm>

      <div className="mb-5 mt-6 flex flex-wrap items-center justify-between gap-3">
        <h2 id="resultats" className="text-lg" aria-live="polite">
          {total === 0 ? "Aucun produit" : `${total} produit${total > 1 ? "s" : ""}`}{filters.q && <> pour « {filters.q} »</>}
        </h2>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {rentable > 0 && (
            <Link href={path + rentoOnly} scroll={false} aria-current={filters.rento ? "true" : undefined}
              className="group flex min-h-[44px] items-center gap-2.5 text-[15px] text-navy">
              <span aria-hidden="true" className="relative h-6 w-10 rounded-full bg-[#b6c6d5] transition-colors after:absolute after:left-[3px] after:top-[3px] after:h-[18px] after:w-[18px] after:rounded-full after:bg-white after:transition-transform group-aria-[current=true]:bg-blue group-aria-[current=true]:after:translate-x-4" />
              Aussi en location Rento
            </Link>
          )}
          {filtered && <Link href={path} className="lien text-[15px]">Effacer les filtres</Link>}
        </div>
      </div>

      {products.length > 0 ? (
        <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((product, index) => <li key={product.id} className="grid"><ProductCard product={product} priority={index < 2} heading="h3" /></li>)}
        </ul>
      ) : (
        <div className="panneau max-w-3xl bg-mist">
          <p className="titre text-xl">Vous ne trouvez pas la bonne référence ?</p>
          <p className="mt-2 text-steel">Le catalogue en ligne n’est qu’une partie de ce que nous pouvons fournir. Envoyez-nous le modèle, la quantité et la ville de livraison.</p>
          <Link href="/contact?sujet=achat" className="bouton bouton-plein mt-5">Demander un devis</Link>
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Pages de résultats" className="mt-10 flex items-center justify-center gap-1.5 font-display text-[15px] font-bold">
          {page > 1 && <Link href={path + toQuery(filters, { page: page - 1 })} rel="prev" className="grid h-11 min-w-11 place-items-center rounded-lg border border-line text-navy hover:border-blue" aria-label="Page précédente"><ChevronLeft className="h-5 w-5" aria-hidden="true" /></Link>}
          {pageNumbers(page, pages).map((number, index) => number === null
            ? <span key={"e" + index} className="px-1 text-steel" aria-hidden="true">…</span>
            : <Link key={number} href={path + toQuery(filters, { page: number })} aria-label={"Page " + number} aria-current={number === page ? "page" : undefined}
                className="grid h-11 min-w-11 place-items-center rounded-lg border border-line text-navy hover:border-blue aria-[current=page]:border-navy aria-[current=page]:bg-navy aria-[current=page]:text-white">{number}</Link>)}
          {page < pages && <Link href={path + toQuery(filters, { page: page + 1 })} rel="next" className="grid h-11 min-w-11 place-items-center rounded-lg border border-line text-navy hover:border-blue" aria-label="Page suivante"><ChevronRight className="h-5 w-5" aria-hidden="true" /></Link>}
        </nav>
      )}
    </section>
  )
}

export function SearchRow({ value = "" }: { value?: string }) {
  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-steel" aria-hidden="true" />
        <input type="search" name="q" defaultValue={value} maxLength={100} placeholder="Modèle, marque, référence" aria-label="Rechercher un produit" enterKeyHint="search" className="champ h-12 pl-11" />
      </div>
      <button type="submit" className="bouton bouton-plein px-4 sm:px-6">Rechercher</button>
    </div>
  )
}

function pageNumbers(page: number, pages: number): (number | null)[] {
  const shown = [...new Set([1, page - 1, page, page + 1, pages])].filter(n => n >= 1 && n <= pages).sort((a, b) => a - b)
  return shown.flatMap((n, i) => (i > 0 && n - shown[i - 1] > 1 ? [null, n] : [n]))
}

export function QuoteBand() {
  return (
    <section className="bg-[#0c263f] text-white">
      <div className="cadre flex flex-col gap-6 py-12 lg:flex-row lg:items-center lg:justify-between lg:py-16">
        <div>
          <h2 className="max-w-[24ch] text-3xl lg:text-4xl">Un parc complet à équiper ?</h2>
          <p className="mt-3 max-w-[60ch] text-[#c2d6e8]">Composez votre liste dans la boutique et demandez un seul devis, ou étalez le budget avec la location Rento.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/ma-liste-besoins" className="bouton bg-white text-navy hover:bg-[#e3f1ff]">Demander un devis</Link>
          <Link href="/rento" className="bouton border border-[#698299] text-white hover:bg-[#1b405f]">Découvrir Rento</Link>
        </div>
      </div>
    </section>
  )
}
