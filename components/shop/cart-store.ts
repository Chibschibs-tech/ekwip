"use client"

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { computeTotals, lineTotal, MAX_LINES, MAX_QUANTITY, type PricedCart } from "@/lib/commerce"

/** Ce que le navigateur garde : de quoi afficher le panier avant que le serveur ne confirme les prix. */
export type SavedItem = {
  id: string; quantity: number; slug: string; name: string; sku: string; price: number; image: string | null; category: string | null
}
export type NewItem = Omit<SavedItem, "quantity">

const KEY = "ekwip_panier"
const LEGACY_KEY = "ekwip_needs_list"
const EMPTY: SavedItem[] = []
const listeners = new Set<() => void>()
let cached: { raw: string | null; items: SavedItem[] } | undefined

const isItem = (value: any): value is SavedItem =>
  value && typeof value.id === "string" && typeof value.name === "string" && typeof value.slug === "string" &&
  Number.isInteger(value.quantity) && value.quantity > 0 && typeof value.price === "number"

function migrate() {
  // L’ancien panier conservait la fiche complète, prix d’achat compris : on ne garde que l’utile et on l’efface.
  const old = localStorage.getItem(LEGACY_KEY)
  if (old === null) return
  localStorage.removeItem(LEGACY_KEY)
  if (localStorage.getItem(KEY) !== null) return
  try {
    const items = (JSON.parse(old) as any[]).map(({ product, quantity }) => ({
      id: product.id, quantity, slug: product.slug, name: product.name, sku: product.sku ?? "", price: product.price,
      image: null, category: product.categoryName ?? null,
    })).filter(isItem)
    if (items.length) localStorage.setItem(KEY, JSON.stringify(items))
  } catch { /* panier illisible : on repart de zéro */ }
}

function read(): SavedItem[] {
  try {
    if (!cached) migrate()
    const raw = localStorage.getItem(KEY)
    if (cached?.raw === raw) return cached.items
    const parsed: unknown = raw ? JSON.parse(raw) : EMPTY
    const items = Array.isArray(parsed) ? parsed.filter(isItem) : EMPTY
    cached = { raw, items: items.length ? items : EMPTY }
  } catch {
    cached ??= { raw: null, items: EMPTY }
  }
  return cached.items
}

function write(items: SavedItem[]) {
  const raw = JSON.stringify(items)
  try { localStorage.setItem(KEY, raw) } catch { /* navigation privée : le panier dure le temps de la page */ }
  cached = { raw, items: items.length ? items : EMPTY }
  try { if (localStorage.getItem(KEY) !== raw) cached.raw = localStorage.getItem(KEY) } catch { /* idem */ }
  listeners.forEach(notify => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  window.addEventListener("storage", notify)
  return () => { listeners.delete(notify); window.removeEventListener("storage", notify) }
}

const bounded = (quantity: number) => Math.max(1, Math.min(MAX_QUANTITY, Math.trunc(quantity) || 1))

export const cart = {
  add(item: NewItem, quantity = 1) {
    const items = read()
    const existing = items.find(line => line.id === item.id)
    if (existing) write(items.map(line => (line.id === item.id ? { ...line, ...item, quantity: bounded(line.quantity + quantity) } : line)))
    else if (items.length < MAX_LINES) write([...items, { ...item, quantity: bounded(quantity) }])
  },
  setQuantity: (id: string, quantity: number) => write(read().map(line => (line.id === id ? { ...line, quantity: bounded(quantity) } : line))),
  remove: (id: string) => write(read().filter(line => line.id !== id)),
  clear: () => write([]),
  /** Reprend les prix et les noms confirmés par le serveur. */
  sync(priced: PricedCart) {
    const current = new Map(priced.lines.map(line => [line.id, line]))
    const items = read().map(item => {
      const line = current.get(item.id)
      return line ? { id: item.id, quantity: item.quantity, slug: line.slug, name: line.name, sku: line.sku, price: line.price, image: line.image, category: line.category } : item
    })
    if (JSON.stringify(items) !== cached?.raw) write(items)
  },
}

export function useCart() {
  const items = useSyncExternalStore(subscribe, read, () => EMPTY)
  return { items, count: items.reduce((sum, item) => sum + item.quantity, 0) }
}

/** Vrai une fois la page prise en charge par le navigateur : le panier n’existe pas côté serveur. */
export const useHydrated = () => useSyncExternalStore(() => () => {}, () => true, () => false)

type Check = { key: string; cart: PricedCart | null; failed: boolean }

/** Panier affiché tout de suite, puis confirmé par le serveur à chaque modification. */
export function usePricedCart() {
  const { items, count } = useCart()
  const [check, setCheck] = useState<Check>({ key: "", cart: null, failed: false })
  const [attempt, setAttempt] = useState(0)
  const key = items.map(item => item.id + ":" + item.quantity).join("|")
  const first = useRef(true)

  useEffect(() => {
    if (!key) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const response = await fetch("/api/panier", {
          method: "POST", headers: { "Content-Type": "application/json" }, signal: controller.signal,
          body: JSON.stringify({ items: key.split("|").map(part => {
            const at = part.lastIndexOf(":")
            return { id: part.slice(0, at), quantity: Number(part.slice(at + 1)) }
          }) }),
        })
        if (!response.ok) throw new Error()
        const priced: PricedCart = await response.json()
        cart.sync(priced)
        setCheck({ key, cart: priced, failed: false })
      } catch {
        if (!controller.signal.aborted) setCheck({ key, cart: null, failed: true })
      }
    }, first.current ? 0 : 250)
    first.current = false
    return () => { clearTimeout(timer); controller.abort() }
  }, [key, attempt])

  const confirmed = check.key === key ? check.cart : null
  const view = useMemo<PricedCart>(() => {
    if (confirmed) return confirmed
    const lines = items.map(({ quantity, price, ...item }) => ({ ...item, quantity, price, total: lineTotal(price, quantity), orderable: true, rentable: false }))
    return { lines, missing: [], totals: computeTotals(lines) }
  }, [confirmed, items])

  const retry = useCallback(() => setAttempt(value => value + 1), [])
  return {
    items, count, view, retry,
    confirmed: confirmed !== null,
    failed: check.key === key && check.failed,
    blocked: confirmed !== null && (confirmed.missing.length > 0 || confirmed.lines.some(line => !line.orderable)),
  }
}
