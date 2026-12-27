import { ChevronLeft, ChevronRight, Search, X } from "lucide-react"
import Link from "next/link"
import { activeFilters, isFiltered, SORTS, toQuery, type FilterGroup as Group, type FilterValue, type Result } from "@/lib/catalogue/search"
import { RESOLUTION_HINTS } from "@/lib/catalogue/specs"
import type { Category } from "@/lib/catalogue/store"
import { FilterCheck, FilterField, FilterForm, FilterSelect } from "./filter-form"
import { FilterGroup, FilterPanel, MoreValues } from "./filter-panel"
import { ProductCard } from "./product-card"

export function Listing({ path, result, categories = [], currentCategory, brand, showTabs = true, showSearch = true }: {
  path: string; result: Result; categories?: Category[]; currentCategory?: string
  /** Page d’une marque : les liens vers les catégories la conservent. */
  brand?: string
  showTabs?: boolean; showSearch?: boolean
}) {
  const { filters, products, total, page, pages, groups, promotions, rentable, perCategory } = result
  const filtered = isFiltered(filters)
  const active = activeFilters(result)
  const clear = filtered && <Link href={path} scroll={false} className="lien inline-flex min-h-[44px] items-center text-[15px]">Effacer les filtres</Link>
  // Une adresse filtrée n’a pas d’intérêt pour un moteur de recherche.
  const rel = filtered ? "nofollow" : undefined
  const price = Number(filters.min !== null) + Number(filters.max !== null) + Number(filters.promo)
  const brandIndex = groups.findIndex(group => group.id === "brand")

  return (
    <section aria-labelledby="resultats" className="cadre py-8 lg:py-12">
      <noscript><style>{".sans-js{display:block!important;position:static!important}.avec-js{display:none!important}"}</style></noscript>
      {showTabs && categories.length > 0 && (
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

      <FilterForm action={path}>
        {showSearch && <div className="mb-4 lg:mb-8"><SearchRow value={filters.q} /></div>}
        <div className="lg:grid lg:grid-cols-[264px_minmax(0,1fr)] lg:gap-9">
          <FilterPanel total={total} active={active.length} clear={clear}>
            {!currentCategory && categories.length > 0 && (
              <FilterGroup name="Catégorie" initiallyOpen>
                <p className="mb-2 text-[13px] text-steel">Choisissez une catégorie pour filtrer par processeur, mémoire, taille d’écran et autres caractéristiques.</p>
                <ul>
                  {categories.filter(category => perCategory.has(category.slug)).map(category => (
                    <li key={category.slug}>
                      <Link href={`/boutique/${category.slug}${toQuery(filters, brand ? { brands: [brand] } : {})}`} rel={filtered || brand ? "nofollow" : undefined}
                        className="flex min-h-[44px] items-center justify-between gap-3 text-[15px] hover:text-blue hover:underline lg:min-h-[36px]">
                        {category.name}<Count value={perCategory.get(category.slug)!} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </FilterGroup>
            )}
            {/* Sans catégorie, le type de produit ferait double emploi avec la liste des catégories : il reste replié. */}
            {groups.slice(0, brandIndex + 1).map(group => <ValueGroup key={group.id} group={group} initiallyOpen={group.id === "brand" || Boolean(currentCategory) || group.values.some(value => value.selected)} />)}
            <FilterGroup name="Prix HT" selected={price} initiallyOpen>
              <div className="flex items-center gap-2">
                <FilterField type="number" name="min" min={0} step="any" inputMode="decimal" value={String(filters.min ?? "")} placeholder="Min." aria-label="Prix minimum en dirhams" className="champ no-spin min-w-0" />
                <span aria-hidden="true">–</span>
                <FilterField type="number" name="max" min={0} step="any" inputMode="decimal" value={String(filters.max ?? "")} placeholder="Max." aria-label="Prix maximum en dirhams" className="champ no-spin min-w-0" />
                <button type="submit" className="bouton bouton-contour min-h-[46px] px-3.5 py-2" aria-label="Appliquer le prix">OK</button>
              </div>
              {(promotions > 0 || filters.promo) && (
                <label className="mt-2 flex min-h-[44px] cursor-pointer items-center gap-3 text-[15px]">
                  <FilterCheck name="promo" value="1" checked={filters.promo} className="h-5 w-5 shrink-0 accent-[#13385c]" />
                  <span className="flex-1">En promotion</span><Count value={promotions} />
                </label>
              )}
            </FilterGroup>
            {groups.slice(brandIndex + 1).map((group, index) => <ValueGroup key={group.id} group={group} initiallyOpen={index < 5 || group.values.some(value => value.selected)} />)}
            {filters.rento && <input type="hidden" name="location" value="1" />}
          </FilterPanel>

          <div className="transition-opacity group-data-[pending=true]/liste:opacity-50">
            <div className="mb-4 mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 lg:mt-0">
              <h2 id="resultats" className="text-lg" aria-live="polite">
                {total === 0 ? "Aucun produit" : `${total} produit${total > 1 ? "s" : ""}`}{filters.q && <> pour « {filters.q} »</>}
              </h2>
              <label className="flex items-center gap-2.5 text-[15px] text-steel"><span className="max-sm:sr-only">Trier par</span>
                <FilterSelect name="tri" value={filters.sort} className="champ !w-auto text-[15px]">
                  {Object.entries(SORTS).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
                </FilterSelect>
              </label>
            </div>
            {(rentable > 0 || filters.rento) && (
              <Link href={path + toQuery(filters, { rento: !filters.rento })} scroll={false} rel="nofollow" aria-current={filters.rento ? "true" : undefined}
                className="group mb-3 flex min-h-[44px] w-fit items-center gap-2.5 text-[15px] text-navy">
                <span aria-hidden="true" className="relative h-6 w-10 rounded-full bg-[#b6c6d5] transition-colors after:absolute after:left-[3px] after:top-[3px] after:h-[18px] after:w-[18px] after:rounded-full after:bg-white after:transition-transform group-aria-[current=true]:bg-blue group-aria-[current=true]:after:translate-x-4" />
                Aussi en location <Count value={rentable} />
              </Link>
            )}

            {active.length > 0 && (
              <div className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-1">
                <ul aria-label="Filtres actifs" className="flex flex-wrap gap-x-2">
                  {active.map(item => (
                    <li key={item.key}>
                      <Link href={path + item.query} scroll={false} rel="nofollow" aria-label={`Retirer le filtre ${item.name} : ${item.label}`} className="group/puce flex min-h-[44px] items-center">
                        <span className="flex items-center gap-1.5 rounded-lg bg-[#dceaf6] py-1.5 pl-3 pr-2 text-[14px] text-navy group-hover/puce:bg-[#c5dcef]">
                          {/* Sur téléphone, la valeur suffit, sauf « Oui » et « Non ». */}
                          <span><span className={"text-steel " + (/^(?:Oui|Non)$/.test(item.label) ? "" : "max-sm:hidden")}>{item.name} : </span><b className="font-bold">{item.label}</b></span><X className="h-4 w-4 shrink-0" aria-hidden="true" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {clear}
              </div>
            )}

            {products.length > 0 ? (
              <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 sm:gap-5 xl:grid-cols-3">
                {products.map((product, index) => <li key={product.id} className="grid"><ProductCard product={product} priority={index < 2} heading="h3" /></li>)}
              </ul>
            ) : (
              <div className="panneau max-w-3xl bg-mist">
                <p className="titre text-xl">{active.length > 1 ? "Aucun produit ne réunit tous ces critères." : "Vous ne trouvez pas la bonne référence ?"}</p>
                <p className="mt-2 text-steel">{active.length > 1 && "Retirez un filtre pour élargir la liste. "}Le catalogue en ligne n’est qu’une partie de ce que nous pouvons fournir. Envoyez-nous le modèle, la quantité et la ville de livraison.</p>
                <Link href="/contact?sujet=achat" className="bouton bouton-plein mt-5">Demander un devis</Link>
              </div>
            )}

            {pages > 1 && (
              <nav aria-label="Pages de résultats" className="mt-10 flex items-center justify-center gap-1.5 font-display text-[15px] font-bold">
                {page > 1 && <Link href={path + toQuery(filters, { page: page - 1 })} rel={rel ?? "prev"} className="grid h-11 min-w-11 place-items-center rounded-lg border border-line text-navy hover:border-blue" aria-label="Page précédente"><ChevronLeft className="h-5 w-5" aria-hidden="true" /></Link>}
                {pageNumbers(page, pages).map((number, index) => number === null
                  ? <span key={"e" + index} className="px-1 text-steel" aria-hidden="true">…</span>
                  : <Link key={number} href={path + toQuery(filters, { page: number })} rel={rel} aria-label={"Page " + number} aria-current={number === page ? "page" : undefined}
                      className="grid h-11 min-w-11 place-items-center rounded-lg border border-line text-navy hover:border-blue aria-[current=page]:border-navy aria-[current=page]:bg-navy aria-[current=page]:text-white">{number}</Link>)}
                {page < pages && <Link href={path + toQuery(filters, { page: page + 1 })} rel={rel ?? "next"} className="grid h-11 min-w-11 place-items-center rounded-lg border border-line text-navy hover:border-blue" aria-label="Page suivante"><ChevronRight className="h-5 w-5" aria-hidden="true" /></Link>}
              </nav>
            )}
          </div>
        </div>
      </FilterForm>
    </section>
  )
}

const Count = ({ value }: { value: number }) => <span className="shrink-0 text-[13px] tabular-nums text-steel">{value}<span className="sr-only"> produit{value > 1 ? "s" : ""}</span></span>

const SHOWN = 6
function ValueGroup({ group, initiallyOpen }: { group: Group; initiallyOpen: boolean }) {
  // Une valeur choisie reste toujours visible, à sa place. Une seule valeur de plus ne justifie pas un bouton.
  const isFirst = (value: FilterValue, index: number) => group.values.length <= SHOWN + 1 || index < SHOWN || value.selected
  const first = group.values.filter(isFirst), rest = group.values.filter((value, index) => !isFirst(value, index))
  return (
    <FilterGroup name={group.name} selected={group.values.filter(value => value.selected).length} initiallyOpen={initiallyOpen}>
      <div role="group" aria-label={group.name}>
        {first.map(value => <Value key={value.slug} group={group} value={value} />)}
        {rest.length > 0 && <MoreValues name={group.name} count={rest.length}>{rest.map(value => <Value key={value.slug} group={group} value={value} />)}</MoreValues>}
      </div>
    </FilterGroup>
  )
}

function Value({ group, value }: { group: Group; value: FilterValue }) {
  const hint = group.id === "attr-resolution" ? RESOLUTION_HINTS[value.label] : undefined
  return (
    <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-[15px] hover:text-blue lg:min-h-[36px]">
      <FilterCheck name={group.param} value={value.slug} checked={value.selected} className="h-5 w-5 shrink-0 accent-[#13385c]" />
      <span className="min-w-0 flex-1 leading-snug">{value.label}{hint && <span className="ml-1.5 text-[13px] text-steel">{hint}</span>}</span>
      <Count value={value.count} />
    </label>
  )
}

export function SearchRow({ value = "" }: { value?: string }) {
  return (
    <div role="search" className="flex gap-2">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-steel" aria-hidden="true" />
        <FilterField type="search" name="q" value={value} maxLength={100} placeholder="Modèle, marque, référence" aria-label="Rechercher un produit" enterKeyHint="search" className="champ h-12 pl-11" />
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
          <p className="mt-3 max-w-[60ch] text-[#c2d6e8]">Composez votre liste dans la boutique et demandez un seul devis, ou étalez le budget avec Ekwip Location.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/ma-liste-besoins" className="bouton bg-white text-navy hover:bg-[#e3f1ff]">Demander un devis</Link>
          <Link href="/location" className="bouton border border-[#698299] text-white hover:bg-[#1b405f]">Découvrir la location</Link>
        </div>
      </div>
    </section>
  )
}
