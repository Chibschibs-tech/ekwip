"use client"

import { Trash2 } from "lucide-react"
import Link from "next/link"
import { formatPrice, FREE_SHIPPING_FROM, type PricedCart, type Totals } from "@/lib/commerce"
import { QuantityField } from "./add-to-cart"
import { cart, type SavedItem } from "./cart-store"
import { ProductVisual } from "./visual"

export function CartLines({ view, items }: { view: PricedCart; items: SavedItem[] }) {
  const missing = items.filter(item => view.missing.includes(item.id))
  return (
    <ul className="divide-y divide-line">
      {view.lines.map(line => (
        <li key={line.id} className="grid grid-cols-[72px_1fr] gap-x-4 gap-y-3 py-5 first:pt-0 sm:grid-cols-[104px_1fr]">
          <Link href={"/boutique/produit/" + line.slug} tabIndex={-1} aria-hidden="true">
            <ProductVisual image={line.image} name={line.name} category={line.category} size={208} className="aspect-square w-full rounded-xl border border-line" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base leading-snug sm:text-lg"><Link href={"/boutique/produit/" + line.slug} className="hover:text-blue">{line.name}</Link></h3>
              <button type="button" onClick={() => cart.remove(line.id)} aria-label={"Retirer : " + line.name}
                className="-mr-2 -mt-1.5 grid h-11 w-11 shrink-0 place-items-center rounded-lg text-steel hover:bg-mist hover:text-red-700"><Trash2 className="h-[18px] w-[18px]" aria-hidden="true" /></button>
            </div>
            <p className="text-[13px] text-steel">Réf. {line.sku} · {formatPrice(line.price)} HT l’unité</p>
            {!line.orderable && <p className="mt-1.5 text-sm font-bold text-red-800">Non disponible à la commande. Vous pouvez le demander en devis.</p>}
          </div>
          <div className="col-span-2 flex flex-wrap items-center justify-between gap-3 sm:col-span-1 sm:col-start-2">
            <QuantityField value={line.quantity} onChange={quantity => cart.setQuantity(line.id, quantity)} label={"Quantité : " + line.name} />
            <p className="titre text-lg tabular-nums text-navy">{formatPrice(line.total)} <span className="font-sans text-sm font-normal text-steel">HT</span></p>
          </div>
        </li>
      ))}
      {missing.map(item => (
        <li key={item.id} className="flex items-start justify-between gap-3 py-5">
          <p><b className="font-display">{item.name}</b><span className="mt-1 block text-sm text-red-800">Ce produit n’est plus au catalogue.</span></p>
          <button type="button" onClick={() => cart.remove(item.id)} className="bouton bouton-contour min-h-[44px] py-2 text-sm">Retirer</button>
        </li>
      ))}
    </ul>
  )
}

export function TotalsTable({ totals, pending = false }: { totals: Totals; pending?: boolean }) {
  const missing = FREE_SHIPPING_FROM - totals.subtotal
  return (
    <div className={pending ? "opacity-60 transition-opacity" : "transition-opacity"}>
      <dl className="space-y-2.5 text-[15px] tabular-nums">
        <div className="flex justify-between gap-4"><dt className="text-steel">Sous-total HT</dt><dd>{formatPrice(totals.subtotal)}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-steel">TVA 20 %</dt><dd>{formatPrice(totals.vat)}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-steel">Livraison</dt><dd>{totals.shipping === 0 ? "Offerte" : formatPrice(totals.shipping)}</dd></div>
        <div className="titre flex justify-between gap-4 border-t border-line pt-3.5 text-xl"><dt>Total TTC</dt><dd className="text-navy">{formatPrice(totals.total)}</dd></div>
      </dl>
      {totals.subtotal > 0 && missing > 0 && <p className="mt-3 text-[13px] text-steel">Livraison offerte à partir de {formatPrice(FREE_SHIPPING_FROM)} HT : il manque {formatPrice(missing)}.</p>}
    </div>
  )
}
