"use client"

import { useRouter } from "next/navigation"
import { cart } from "@/components/shop/cart-store"

/** Remet les articles d’une commande au panier. Le panier affiche ensuite les prix actuels. */
export function Reorder({ items }: { items: { id: string; name: string; sku: string; quantity: number; price: number }[] }) {
  const router = useRouter()
  if (!items.length) return null
  return (
    <button type="button" className="bouton bouton-contour min-h-[44px] py-2 text-sm" onClick={() => {
      for (const { quantity, ...item } of items) cart.add({ ...item, slug: "", image: null, category: null }, quantity)
      router.push("/boutique/panier")
    }}>Commander à nouveau</button>
  )
}
