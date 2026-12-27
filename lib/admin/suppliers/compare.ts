import { searchable } from "../../catalogue/text"
import { slugify } from "../schemas"
import { KIND_IDS, SUPPLIER_IDS, type Kind, type Offer, type PriceRule, type SupplierId } from "./model"
import { sameAmount, sellingPrice, variation } from "./pricing"
import { proposer, type Named } from "./proposal"
import { differsByRegion, normalizeReference } from "./reference"
import { suggest } from "./similar"

/** `ref` : « liste:position ». `date` : date de la liste, au format AAAA-MM-JJ. */
export type ListedOffer = Offer & { ref: string; supplier: SupplierId; key: string; date: string }
export type ShopProduct = {
  id: string; sku: string; name: string; text: string; reference: string | null; status: string
  categoryId: string | null; brandId: string | null; price: number; cost: number | null; stock: number
  locked: boolean
  /** Dernier prix posé par une mise à jour, sinon prix que donnait la règle de départ. Un autre prix a été saisi à la main. */
  expectedPrice: number | null
  /** Stock d’avant, si une mise à jour a rendu le produit indisponible. */
  stockBefore: number | null
}
export type Link = { supplier: string; key: string; productId: string; same: boolean }
/** Réponses du propriétaire, gardées quand la comparaison est refaite. */
export type Decision = { kind?: string; price?: number | null; selected?: boolean; offer?: string | null; categoryId?: string | null; brandId?: string | null }

export type Item = {
  key: string; kind: Kind; productId: string | null; sku: string | null; name: string; slug: string | null; referenceKey: string | null
  supplier: SupplierId | null; offers: string[]; offer: string | null; cheaper: number | null; change: number | null
  oldCost: number | null; newCost: number | null; oldPrice: number | null; newPrice: number | null; oldStock: number | null; newStock: number | null
  categoryId: string | null; brandId: string | null; reasons: string[]; search: string; rank: number
  selectable: boolean; selected: boolean; decisions: Decision
}
export type Input = {
  products: ShopProduct[]; offers: ListedOffer[]; links: Link[]; rule: PriceRule; decisions: Map<string, Decision>
  categories: Named[]; brands: Named[]
}

/** Un nouveau produit reçoit le même stock que les produits déjà importés : le site confirme la disponibilité après la commande. */
export const NEW_STOCK = 10

type Quote = { supplier: SupplierId; offers: ListedOffer[]; best: ListedOffer | null; state: "ok" | "rupture" | "nc" | "illisible" | "doublon"; repeated: boolean }

/** Ce qu’un fournisseur propose pour une référence. La liste la plus récente l’emporte ; deux prix à la même date demandent une réponse. */
function quote(supplier: SupplierId, offers: ListedOffer[], chosen?: string | null): Quote {
  const picked = offers.find(offer => offer.ref === chosen && offer.price !== null)
  if (picked) return { supplier, offers, best: picked, state: "ok", repeated: false }
  const newest = offers.reduce((date, offer) => (offer.date > date ? offer.date : date), "")
  const current = offers.filter(offer => offer.date === newest), priced = current.filter(offer => offer.price !== null)
  if (!priced.length) return { supplier, offers, best: null, state: current.every(offer => offer.issue && offer.issue !== "designation") ? "illisible" : "nc", repeated: false }
  if (priced.some(offer => !sameAmount(offer.price, priced[0].price))) return { supplier, offers, best: null, state: "doublon", repeated: true }
  const best = priced.find(offer => offer.available !== false && offer.designation) ?? priced.find(offer => offer.available !== false) ?? priced[0]
  return { supplier, offers, best, state: best.available === false ? "rupture" : "ok", repeated: current.length > 1 }
}

type Choice = { offer: ListedOffer | null; blocked: Kind | null; soldOut: boolean; reasons: string[]; cheaper: number | null }

/** Joutech d’abord, Disway ensuite, sauf si le propriétaire a choisi une autre ligne. */
function choose(quotes: Quote[], chosen?: string | null): Choice {
  const reasons: string[] = []
  const picked = chosen ? quotes.find(item => item.best?.ref === chosen) : undefined
  let used: Quote | undefined = picked
  if (picked) reasons.push("choix")
  for (const item of quotes) {
    if (used) break
    if (item.state === "doublon") return { offer: null, blocked: "doublon", soldOut: false, reasons, cheaper: null }
    if (item.state === "ok") used = item
  }
  const soldOut = !used && quotes.some(item => item.state === "rupture")
  used ??= quotes.find(item => item.state === "rupture")
  if (!used) return { offer: null, blocked: quotes.some(item => item.state === "nc") ? "nc" : "illisible", soldOut: false, reasons, cheaper: null }

  const first = quotes.find(item => item.supplier === SUPPLIER_IDS[0])
  if (used.supplier !== SUPPLIER_IDS[0] && !picked) {
    if (!first) reasons.push("seul-disway")
    else if (first.state === "nc") reasons.push("nc-prioritaire")
    else if (first.state === "rupture") reasons.push("rupture-prioritaire")
  }
  if (used.repeated) reasons.push("doublon-identique")
  if (soldOut) reasons.push("rupture")
  const price = used.best!.price!
  const others = quotes.filter(item => item !== used && item.state === "ok" && item.best!.price! < price)
  return { offer: used.best, blocked: null, soldOut, reasons, cheaper: others.length ? Math.round((price - Math.min(...others.map(item => item.best!.price!))) * 100) / 100 : null }
}

/** Nom enregistré : début de la désignation, comme pour les produits déjà importés. La boutique le complète à l’affichage. */
const shortName = (designation: string) => designation.split(",")[0].trim().slice(0, 255)
const push = <K, V>(map: Map<K, V[]>, key: K, value: V) => { const list = map.get(key); if (list) list.push(value); else map.set(key, [value]) }

/** Compare les listes à la boutique. Ne modifie rien : le résultat est enregistré, affiché, puis appliqué tel quel. */
export function compare({ products, offers, links, rule, decisions, categories, brands }: Input): Item[] {
  const items: Item[] = []
  const byKey = new Map<string, ListedOffer[]>()
  for (const offer of offers) if (offer.key.length >= 2) push(byKey, offer.key, offer)
  const verdict = new Map(links.map(link => [[link.supplier, link.key, link.productId].join("|"), link.same]))
  const refused = (key: string, productId: string) => SUPPLIER_IDS.some(supplier => verdict.get([supplier, key, productId].join("|")) === false)
  const linked = new Map<string, Link[]>()
  for (const link of links) if (link.same) push(linked, link.productId, link)

  const quotesOf = (list: ListedOffer[], chosen?: string | null) =>
    SUPPLIER_IDS.map(supplier => ({ supplier, list: list.filter(offer => offer.supplier === supplier) })).filter(group => group.list.length)
      .map(group => quote(group.supplier, group.list, chosen))

  // 1. Produits de la boutique, rapprochés par leur référence constructeur ou par une réponse déjà donnée.
  const used = new Set<string>(), suppliersOf = new Map<string, Set<string>>()
  const matched = products.map(product => {
    const key = normalizeReference(product.reference ?? "")
    const direct = (key.length >= 2 ? byKey.get(key) ?? [] : []).filter(offer => verdict.get([offer.supplier, key, product.id].join("|")) !== false)
    const manual = (linked.get(product.id) ?? []).flatMap(link => (byKey.get(link.key) ?? []).filter(offer => offer.supplier === link.supplier && link.key !== key))
    for (const offer of [...direct, ...manual]) used.add(offer.supplier + "|" + offer.key)
    suppliersOf.set(product.id, new Set([...direct, ...manual].map(offer => offer.supplier)))
    return { product, key, list: [...direct, ...manual], manual: manual.length > 0 }
  })
  const sharing = new Map<string, number>()
  for (const { product, key } of matched) if (key && product.status !== "archived") sharing.set(key, (sharing.get(key) ?? 0) + 1)

  // 2. Lignes sans produit : ressemblances à confirmer, sinon nouveaux produits.
  const orphans = [...byKey].map(([key, list]) => ({ key, list: list.filter(offer => !used.has(offer.supplier + "|" + offer.key)) })).filter(orphan => orphan.list.length)
  const suggestions = new Map(suggest(
    orphans.map(({ key, list }) => ({ key, designation: list.map(offer => offer.designation).find(Boolean) ?? "", suppliers: [...new Set(list.map(offer => offer.supplier))] })),
    matched.filter(({ product }) => product.status !== "archived").map(({ product, key }) => ({ id: product.id, key, text: product.text })),
    (productId, supplier) => suppliersOf.get(productId)?.has(supplier) ?? false, refused,
  ).map(suggestion => [suggestion.key, suggestion]))
  const waiting = new Set([...suggestions.values()].map(suggestion => suggestion.productId))

  const search = (...parts: (string | null | undefined)[]) => searchable(...parts).slice(0, 2000)
  const texts = (list: ListedOffer[]) => list.flatMap(offer => [offer.reference, offer.key, offer.sheet, offer.section, offer.designation])

  for (const { product, key, list, manual } of matched) {
    const decision = decisions.get(product.id) ?? {}
    const base = {
      key: product.id, productId: product.id, sku: product.sku, name: product.name, slug: null, referenceKey: key || null, supplier: null, offers: list.map(offer => offer.ref), offer: null,
      cheaper: null, change: null, oldCost: product.cost, newCost: product.cost, oldPrice: product.price, newPrice: product.price, oldStock: product.stock, newStock: product.stock,
      categoryId: product.categoryId, brandId: product.brandId, search: search(product.sku, product.name, product.reference, ...texts(list)), decisions: decision,
    }
    const shared = (sharing.get(key) ?? 0) > 1 && list.length ? ["partage"] : []
    const add = (kind: Kind, change: Partial<Item> & { reasons: string[] }, selectable = false) =>
      items.push({ ...base, kind, selectable, selected: false, rank: 0, ...change, reasons: [...change.reasons, ...(manual ? ["lien"] : []), ...shared] })

    if (product.status === "archived") { add("inchange", { reasons: ["archive"] }); continue }
    if (!list.length) {
      const pending = waiting.has(product.id)
      if (product.stock <= 0 && !pending) add("inchange", { reasons: ["deja-indisponible"] })
      else add("absent", { newStock: 0, reasons: pending ? ["a-rapprocher"] : [] }, !pending)
      continue
    }
    const { offer, blocked, soldOut, reasons, cheaper } = choose(quotesOf(list, decision.offer), decision.offer)
    if (!offer) { add(blocked!, { reasons }); continue }
    if (soldOut) {
      if (product.stock <= 0) add("inchange", { supplier: offer.supplier, offer: offer.ref, reasons: ["rupture", "deja-indisponible"] })
      else add("absent", { supplier: offer.supplier, offer: offer.ref, newStock: 0, reasons }, true)
      continue
    }

    const newCost = offer.price!, newPrice = product.locked ? product.price : sellingPrice(newCost, product.categoryId, rule)
    const newStock = product.stock <= 0 && product.stockBefore ? product.stockBefore : product.stock
    const costChange = variation(product.cost, newCost), priceChange = variation(product.price, newPrice)
    const change = Math.abs(costChange ?? 0) > Math.abs(priceChange ?? 0) ? costChange : priceChange
    const sameCost = sameAmount(product.cost, newCost), samePrice = sameAmount(product.price, newPrice), back = newStock !== product.stock
    const typed = !product.locked && (product.expectedPrice === null || Math.abs(product.price - product.expectedPrice) > 0.011)
    const loss = product.locked && newCost >= product.price
    const kind: Kind = product.locked ? (loss && !sameCost ? "ecart" : "verrouille")
      : sameCost && samePrice && !back ? "inchange"
      : typed && !samePrice ? "manuel"
      : Math.abs(change ?? 0) >= rule.threshold ? "ecart"
      : back ? "retour"
      : (priceChange || costChange || 0) > 0 || (product.cost !== null && newCost > product.cost) ? "hausse" : "baisse"
    if (sameCost && !samePrice && kind !== "manuel") reasons.push("coefficient")
    if (loss) reasons.push("perte")
    add(kind, { supplier: offer.supplier, offer: offer.ref, cheaper, change, newCost, newPrice, newStock, reasons }, !(sameCost && samePrice && !back))
  }

  // 3. Nouveaux produits, doublons et lignes sans prix.
  const known = matched.flatMap(({ product, list }) => list.slice(0, 2).map(offer => ({ ...offer, categoryId: product.categoryId, brandId: product.brandId })))
  const propose = proposer(categories, brands, known)
  const names = new Map(products.map(product => [product.id, product]))
  const stem = (key: string) => key.slice(0, 6), stems = new Map<string, string[]>()
  for (const { key } of orphans) push(stems, stem(key), key)
  for (const { key, list } of orphans) {
    const suggestion = suggestions.get(key), id = (suggestion ? "link:" : "new:") + key
    const decision = decisions.get(id) ?? {}
    const { offer, blocked, soldOut, reasons, cheaper } = choose(quotesOf(list, decision.offer), decision.offer)
    const shown = offer ?? list.find(item => item.designation) ?? list[0]
    const designation = shown.designation || list.map(item => item.designation).find(Boolean) || ""
    const base = {
      key: id, productId: null as string | null, sku: null as string | null, name: shortName(designation) || shown.reference, slug: null as string | null, referenceKey: key, supplier: shown.supplier, offers: list.map(item => item.ref),
      offer: offer?.ref ?? null, cheaper, change: null, oldCost: null, newCost: offer?.price ?? null, oldPrice: null, newPrice: null as number | null, oldStock: null, newStock: null as number | null,
      categoryId: null as string | null, brandId: null as string | null, reasons, rank: 0, selectable: false, selected: false, decisions: decision,
    }
    if (suggestion) {
      const product = names.get(suggestion.productId)!
      items.push({ ...base, kind: "rapprochement", productId: product.id, sku: product.sku, name: product.name, oldCost: product.cost, oldPrice: product.price,
        reasons: [suggestion.reason, ...reasons], search: search(product.sku, product.name, product.reference, ...texts(list)), selectable: true })
      continue
    }
    const proposal = propose({ ...shown, designation })
    const categoryId = decision.categoryId === undefined ? proposal.categoryId : decision.categoryId
    const brandId = decision.brandId === undefined ? proposal.brandId : decision.brandId
    const ready = offer !== null && designation !== ""
    if (stems.get(stem(key))!.some(other => differsByRegion(key, other))) reasons.push("jumeau")
    items.push({
      ...base, kind: blocked ?? (ready ? "nouveau" : "illisible"), categoryId, brandId, selectable: ready, slug: slugify(base.name) || "produit",
      newPrice: ready ? sellingPrice(offer!.price!, categoryId, rule) : null, newStock: ready ? (soldOut ? 0 : NEW_STOCK) : null,
      reasons: ready || blocked ? reasons : [...reasons, "designation"], search: search(...texts(list)),
    })
  }
  for (const offer of offers) {
    if (offer.key.length >= 2) continue
    items.push({ key: "row:" + offer.ref, kind: "illisible", productId: null, sku: null, name: shortName(offer.designation) || offer.reference || "Ligne sans référence", slug: null, referenceKey: null, supplier: offer.supplier,
      offers: [offer.ref], offer: null, cheaper: null, change: null, oldCost: null, newCost: null, oldPrice: null, newPrice: null, oldStock: null, newStock: null,
      categoryId: null, brandId: null, reasons: [], search: search(offer.reference, offer.sheet, offer.designation), rank: 0, selectable: false, selected: false, decisions: {} })
  }

  return order(items.map(select))
}

const CHECKED = new Set<Kind>(["hausse", "baisse", "retour", "verrouille"])

/** Coche par défaut les lignes sans surprise. Une réponse déjà donnée est gardée tant que la proposition n’a pas changé. */
function select(item: Item): Item {
  if (!item.selectable) return item
  const { selected, kind, price } = item.decisions
  const still = selected !== undefined && kind === item.kind && (["nouveau", "absent", "rapprochement"].includes(item.kind) || sameAmount(price ?? null, item.newPrice))
  return { ...item, selected: still ? selected : CHECKED.has(item.kind) }
}

/** Les plus fortes variations et les ressemblances les plus sûres d’abord, puis l’ordre alphabétique. Les nouveautés suivent l’ordre de la liste. */
function order(items: Item[]) {
  const doubt = (item: Item) => (item.kind === "rapprochement" ? ["suffixe", "contenue", "nom"].indexOf(item.reasons[0]) : 0)
  const sorted = items.sort((a, b) => KIND_IDS.indexOf(a.kind) - KIND_IDS.indexOf(b.kind) || doubt(a) - doubt(b) || Math.abs(b.change ?? 0) - Math.abs(a.change ?? 0) || (a.kind === "nouveau" ? 0 : a.name.localeCompare(b.name, "fr")))
  sorted.forEach((item, index) => { item.rank = index })
  return sorted
}
