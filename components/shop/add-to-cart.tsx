"use client"

import { Check, Minus, Plus, ShoppingCart } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { MAX_QUANTITY } from "@/lib/commerce"
import { track } from "@/lib/mesure"
import { cn } from "@/lib/utils"
import { cart, useCart, type NewItem } from "./cart-store"

export function QuantityField({ value, onChange, label, className }: { value: number; onChange: (value: number) => void; label: string; className?: string }) {
  const [draft, setDraft] = useState<string | null>(null)
  const commit = (text: string) => {
    setDraft(null)
    const number = Math.trunc(Number(text))
    if (number >= 1 && number !== value) onChange(Math.min(MAX_QUANTITY, number))
  }
  return (
    <div className={cn("flex h-12 items-center rounded-[9px] border border-[#b1c3d4] bg-white", className)}>
      <button type="button" className="grid h-full w-11 place-items-center text-navy disabled:text-[#9caebe]" aria-label={"Diminuer : " + label}
        disabled={value <= 1} onClick={() => onChange(value - 1)}><Minus className="h-4 w-4" aria-hidden="true" /></button>
      <input type="number" inputMode="numeric" min={1} max={MAX_QUANTITY} aria-label={label} value={draft ?? value}
        onChange={event => setDraft(event.target.value)} onBlur={event => commit(event.target.value)}
        onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); commit(event.currentTarget.value) } }}
        className="no-spin h-full w-12 border-x border-line bg-transparent text-center font-display font-bold" />
      <button type="button" className="grid h-full w-11 place-items-center text-navy disabled:text-[#9caebe]" aria-label={"Augmenter : " + label}
        disabled={value >= MAX_QUANTITY} onClick={() => onChange(value + 1)}><Plus className="h-4 w-4" aria-hidden="true" /></button>
    </div>
  )
}

/** Bouton des grilles : confirme sur place, sans fenêtre ni changement de page. */
export function AddToCart({ product, quantity = 1, className, label = "Ajouter au panier", compact = false }: {
  product: NewItem; quantity?: number; className?: string; label?: string
  /** Bouton carré, avec l’icône seule. */
  compact?: boolean
}) {
  const [added, setAdded] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <>
      <button type="button" className={cn("bouton bouton-plein", compact && "h-11 min-h-0 w-11 p-0", className)} aria-label={`${label} : ${product.name}`} title={compact ? label : undefined}
        onClick={() => {
          cart.add(product, quantity)
          track({ type: "panier", item: { id: product.id, name: product.name, price: product.price, quantity } })
          setAdded(true)
          clearTimeout(timer.current)
          timer.current = setTimeout(() => setAdded(false), 2500)
        }}>
        {added ? <Check className="h-5 w-5" aria-hidden="true" /> : <ShoppingCart className="h-5 w-5" aria-hidden="true" />}
        {!compact && (added ? "Ajouté" : label)}
      </button>
      <span role="status" className="sr-only">{added ? `${product.name} ajouté au panier` : ""}</span>
    </>
  )
}

export function ProductPurchase({ product, orderable }: { product: NewItem; orderable: boolean }) {
  const [quantity, setQuantity] = useState(1)
  const { items } = useCart()
  const inCart = items.find(item => item.id === product.id)?.quantity ?? 0
  const { id, name, price } = product
  useEffect(() => track({ type: "produit", item: { id, name, price } }), [id, name, price])

  if (!orderable) {
    return (
      <div className="space-y-3">
        <p className="text-[15px] text-steel">Cet article n’est pas disponible à la commande en ligne. Ajoutez-le à votre liste : nous vérifions l’approvisionnement ou proposons un équivalent dans le devis.</p>
        <AddToCart product={product} label="Ajouter à ma liste" className="w-full" />
        {inCart > 0 && <Link href="/ma-liste-besoins" className="bouton bouton-contour w-full">Demander un devis</Link>}
      </div>
    )
  }
  return (
    <div className="space-y-3">
      <div className="flex gap-3">
        <QuantityField value={quantity} onChange={setQuantity} label="Quantité" />
        <AddToCart product={product} quantity={quantity} className="flex-1 px-3" />
      </div>
      {inCart > 0 && (
        <Link href="/boutique/panier" className="bouton bouton-contour w-full">Voir mon panier ({inCart} de cet article)</Link>
      )}
    </div>
  )
}
