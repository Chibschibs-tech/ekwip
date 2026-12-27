import { searchable } from "../../catalogue/text"
import { differsByRegion, normalizeReference } from "./reference"

export type Known = { id: string; key: string; text: string }
export type Unknown = { key: string; designation: string; suppliers: string[] }
export type Suggestion = { key: string; productId: string; reason: "suffixe" | "contenue" | "nom" }

/**
 * Propose un produit de la boutique pour une ligne sans référence commune. Ce ne sont que des questions posées
 * au propriétaire : aucun résultat n’est appliqué sans sa réponse.
 *
 * - `products` : produits qui peuvent recevoir une proposition, avec les fournisseurs qui les ont déjà ;
 * - la proximité des noms n’est essayée que pour les produits absents de toutes les listes.
 */
export function suggest(unknown: Unknown[], products: Known[], has: (productId: string, supplier: string) => boolean, refused: (key: string, productId: string) => boolean): Suggestion[] {
  const results = new Map<string, Suggestion>()
  const free = (item: Unknown, product: Known) => !refused(item.key, product.id) && !item.suppliers.some(supplier => has(product.id, supplier))
  const byKey = new Map(products.filter(product => product.key).map(product => [product.key, product]))
  const byStem = new Map<string, Known[]>()
  const stems = (key: string) => [key.replace(/#[A-Z0-9]{2,3}$/, ""), key.replace(/#?[A-Z]{3}$/, ""), key.replace(/#?[A-Z]{2}$/, ""), key]
  for (const product of byKey.values()) for (const stem of new Set(stems(product.key))) byStem.set(stem, [...(byStem.get(stem) ?? []), product])

  for (const item of unknown) {
    const region = stems(item.key).flatMap(stem => byStem.get(stem) ?? []).find(product => differsByRegion(item.key, product.key) && free(item, product))
    if (region) { results.set(item.key, { key: item.key, productId: region.id, reason: "suffixe" }); continue }
    const inside = item.designation.split(/[\s,;()/]+/).map(normalizeReference)
      .filter(word => word.length >= 6 && /\d/.test(word) && /[A-Z]/.test(word)).map(word => byKey.get(word)).find(product => product && free(item, product))
    if (inside) results.set(item.key, { key: item.key, productId: inside.id, reason: "contenue" })
  }

  const absent = products.filter(product => !["joutech", "disway"].some(supplier => has(product.id, supplier)))
  return [...results.values(), ...byName(unknown.filter(item => !results.has(item.key)), absent, free)]
}

const words = (text: string) => new Set(searchable(text).split(/[^a-z0-9]+/).filter(word => word.length >= 2))
const numbers = (set: Set<string>) => [...set].filter(word => /\d/.test(word))

/** Mots en commun, les plus rares comptant le plus. Deux configurations d’un même modèle diffèrent par leurs chiffres : elles sont écartées. */
function byName(unknown: Unknown[], products: Known[], free: (item: Unknown, product: Known) => boolean): Suggestion[] {
  const items = unknown.map(item => ({ item, words: words(item.designation) })), known = products.map(product => ({ product, words: words(product.text) }))
  const frequency = new Map<string, number>()
  for (const { words } of [...items, ...known]) for (const word of words) frequency.set(word, (frequency.get(word) ?? 0) + 1)
  const weight = (word: string) => 1 / Math.log2(1 + (frequency.get(word) ?? 1))
  const total = (list: Iterable<string>) => [...list].reduce((sum, word) => sum + weight(word), 0)
  const byWord = new Map<string, typeof items>()
  for (const entry of items) for (const word of entry.words) byWord.set(word, [...(byWord.get(word) ?? []), entry])

  const pairs: { score: number; item: Unknown; product: Known }[] = []
  for (const { product, words: mine } of known) {
    if (mine.size < 3) continue
    const near = new Set([...mine].filter(word => (frequency.get(word) ?? 0) <= 40).flatMap(word => byWord.get(word) ?? []))
    for (const { item, words: theirs } of near) {
      const shared = [...mine].filter(word => theirs.has(word))
      const score = total(shared) / total(new Set([...mine, ...theirs]))
      const [a, b] = [numbers(mine), numbers(theirs)]
      const sameNumbers = a.filter(word => theirs.has(word)).length / Math.max(1, new Set([...a, ...b]).size)
      if (score >= 0.6 && (a.length + b.length === 0 || sameNumbers >= 0.8) && free(item, product)) pairs.push({ score, item, product })
    }
  }
  const usedItems = new Set<string>(), usedProducts = new Set<string>()
  return pairs.sort((a, b) => b.score - a.score).flatMap(({ item, product }) => {
    if (usedItems.has(item.key) || usedProducts.has(product.id)) return []
    usedItems.add(item.key)
    usedProducts.add(product.id)
    return [{ key: item.key, productId: product.id, reason: "nom" as const }]
  })
}
