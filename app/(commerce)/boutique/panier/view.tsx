"use client"

import { ShoppingCart } from "lucide-react"
import Link from "next/link"
import { CartLines, TotalsTable } from "@/components/shop/cart-lines"
import { useHydrated, usePricedCart } from "@/components/shop/cart-store"
import { RentoOffer } from "@/components/shop/rento-offer"

export function CartView() {
  const hydrated = useHydrated()
  const { items, view, confirmed, failed, blocked, retry } = usePricedCart()

  if (!hydrated) return <div className="cadre min-h-[60vh] py-9"><h1 className="text-3xl lg:text-5xl">Panier</h1><p className="mt-4 text-steel">Chargement de votre panier…</p></div>
  if (items.length === 0) {
    return (
      <div className="cadre flex min-h-[60vh] flex-col items-start justify-center py-12">
        <ShoppingCart className="h-10 w-10 text-blue" strokeWidth={1.4} aria-hidden="true" />
        <h1 className="mt-5 text-3xl lg:text-5xl">Votre panier est vide.</h1>
        <p className="mt-3 max-w-[52ch] text-steel">Ajoutez des produits depuis la boutique. Vous pourrez ensuite commander ou demander un devis pour l’ensemble.</p>
        <Link href="/boutique" className="bouton bouton-plein mt-6">Parcourir la boutique</Link>
      </div>
    )
  }

  const rentable = view.lines.filter(line => line.rentable)

  return (
    <div className="cadre py-7 lg:py-12">
      <h1 className="text-3xl lg:text-5xl">Panier</h1>
      <div className="mt-6 grid gap-7 lg:mt-9 lg:grid-cols-[1fr_380px] lg:gap-10">
        <div>
          <section aria-label="Articles" className="panneau"><CartLines view={view} items={items} /></section>
          {rentable.length > 0 && <RentoOffer items={rentable} className="mt-5" />}
        </div>
        <section aria-labelledby="total" className="panneau bg-mist lg:sticky lg:top-[106px] lg:self-start">
          <h2 id="total" className="mb-4 text-xl">Récapitulatif</h2>
          <TotalsTable totals={view.totals} pending={!confirmed && !failed} />
          {failed && <p role="alert" className="mt-4 text-sm text-red-800">Les prix n’ont pas pu être vérifiés. <button type="button" onClick={retry} className="lien">Réessayer</button></p>}
          {blocked && <p role="status" className="mt-4 text-sm text-red-800">Retirez les articles non disponibles pour commander, ou demandez un devis pour l’ensemble.</p>}
          <div className="mt-5 space-y-3">
            {blocked
              ? <button type="button" disabled className="bouton bouton-plein w-full">Passer la commande</button>
              : <Link href="/boutique/checkout" className="bouton bouton-plein w-full">Passer la commande</Link>}
            <Link href="/ma-liste-besoins" className="bouton bouton-contour w-full">Demander un devis</Link>
          </div>
          <p className="mt-4 text-[13px] text-steel">Aucun paiement en ligne. Vous réglez à la livraison ou par virement, après confirmation d’Ekwip.</p>
        </section>
      </div>
      <Link href="/boutique" className="lien mt-7 inline-block">Continuer mes achats</Link>
    </div>
  )
}
