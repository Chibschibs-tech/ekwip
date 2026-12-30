import { VAT_RATE, withVat } from "../../commerce"
import { normalizeReference } from "../suppliers/reference"
import type { Offer } from "./page"

/** Un écart plus grand vient souvent d’une erreur de référence ou de saisie : il n’est pas coché d’avance. */
export const LARGE_GAP = 30

export type Kind = "hausse" | "baisse"
/** « rupture » : en vente chez nous, épuisé chez Joutech. « retour » : l’inverse. */
export type StockChange = "rupture" | "retour"
export type Field = "prix" | "stock"
export type WatchedProduct = { id: string; name: string; sku: string; reference: string | null; price: number; stock: number; category: string | null; brand: string | null }
export type StoredOffer = { key: string; exact: boolean; name: string; url: string; price: number | null; inStock: boolean; previous: number | null; changedAt: string | null; stockChangedAt: string | null }
export type Line = WatchedProduct & {
  ours: number; theirs: number | null; gap: number; kind: Kind | null; large: boolean; kept: boolean
  stockChange: StockChange | null; stockKept: boolean; stockChangedAt: string | null; inStock: boolean; url: string; theirName: string; previous: number | null; changedAt: string | null
}

/** Prix HT enregistré pour que la boutique affiche exactement le prix TTC de Joutech. */
export const withoutVat = (amount: number) => {
  const base = Math.round((amount * 100 * 100) / (100 + VAT_RATE))
  return [base, base - 1, base + 1].map(cents => cents / 100).find(price => withVat(price) === amount) ?? base / 100
}

type Matched = Offer & { key: string; exact: boolean }

/** Offres de la page qui correspondent à une référence de la boutique. La référence déclarée passe avant celle du nom. */
export function matchOffers(offers: Offer[], known: Set<string>): Matched[] {
  return offers.flatMap((offer): Matched[] => {
    const own = normalizeReference(offer.reference)
    if (own && known.has(own)) return [{ ...offer, key: own, exact: true }]
    const key = offer.codes.map(normalizeReference).find(code => code.length >= 4 && known.has(code))
    return key ? [{ ...offer, key, exact: false }] : []
  })
}

/** Une ligne par produit retrouvé chez Joutech, et les produits introuvables. */
export function compare(products: WatchedProduct[], offers: StoredOffer[], kept: Map<string, number>, stockKept = new Map<string, number>()): { lines: Line[]; missing: WatchedProduct[] } {
  const byKey = new Map<string, StoredOffer>()
  const better = (a: StoredOffer, b: StoredOffer) => Number(b.exact) - Number(a.exact) || Number(b.price !== null) - Number(a.price !== null)
    || Number(b.inStock) - Number(a.inStock) || (a.price ?? 0) - (b.price ?? 0)
  for (const offer of offers) {
    const current = byKey.get(offer.key)
    if (!current || better(offer, current) < 0) byKey.set(offer.key, offer)
  }
  const missing: WatchedProduct[] = []
  const lines = products.flatMap((product): Line[] => {
    const offer = product.reference ? byKey.get(normalizeReference(product.reference)) : undefined
    if (!offer) { missing.push(product); return [] }
    const ours = withVat(product.price), theirs = offer.price
    const gap = theirs === null || ours === 0 ? 0 : ((theirs - ours) / ours) * 100
    return [{
      ...product, ours, theirs, gap, large: Math.abs(gap) > LARGE_GAP,
      kind: theirs === null || theirs === ours ? null : theirs > ours ? "hausse" : "baisse",
      // « Garder notre prix » vaut tant que Joutech affiche le même prix.
      kept: theirs !== null && kept.get(product.id) === theirs,
      stockChange: offer.inStock === product.stock > 0 ? null : offer.inStock ? "retour" : "rupture",
      stockKept: stockKept.get(product.id) === Number(offer.inStock), stockChangedAt: offer.stockChangedAt,
      inStock: offer.inStock, url: offer.url, theirName: offer.name, previous: offer.previous, changedAt: offer.changedAt,
    }]
  })
  return { lines, missing }
}

export const isWaiting = (line: Line) => line.kind !== null && !line.kept
export const stockWaiting = (line: Line) => line.stockChange !== null && !line.stockKept
