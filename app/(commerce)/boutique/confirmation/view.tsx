"use client"

import { CheckCircle2 } from "lucide-react"
import Link from "next/link"
import { useMemo } from "react"
import { TotalsTable } from "@/components/shop/cart-lines"
import { useHydrated } from "@/components/shop/cart-store"
import { formatPrice, PAYMENT_METHODS, type PaymentMethod, type Totals } from "@/lib/commerce"
import { site, whatsapp } from "@/lib/site"
import { RECEIPT_KEY } from "../checkout/view"

type Receipt = { orderNumber: string; mail: string; totals: Totals; payment: PaymentMethod; email: string; lines: { name: string; quantity: number; total: number }[] }

export function ConfirmationView({ number }: { number: string | null }) {
  const hydrated = useHydrated()
  // Le détail reste dans l’onglet du client. L’adresse seule n’affiche que le numéro.
  const receipt = useMemo<Receipt | null>(() => {
    if (!hydrated) return null
    try {
      const saved = JSON.parse(sessionStorage.getItem(RECEIPT_KEY) ?? "null") as Receipt | null
      return saved?.orderNumber === number ? saved : null
    } catch { return null }
  }, [hydrated, number])

  if (!number) {
    return (
      <div className="cadre min-h-[60vh] py-12">
        <h1 className="text-3xl lg:text-5xl">Retrouver une commande</h1>
        <p className="mt-3 text-steel">L’espace client affiche vos commandes et vos demandes de devis.</p>
        <Link href="/portail-client" className="bouton bouton-plein mt-6">Ouvrir l’espace client</Link>
      </div>
    )
  }
  return (
    <div className="cadre py-10 lg:py-16">
      <CheckCircle2 className="h-11 w-11 text-[#14804a]" strokeWidth={1.6} aria-hidden="true" />
      <h1 className="mt-5 text-3xl lg:text-5xl">Votre commande est enregistrée.</h1>
      <p className="mt-3 text-lg">Numéro de commande : <strong className="font-display">{number}</strong></p>
      <div className="mt-8 grid gap-7 lg:grid-cols-[1fr_420px] lg:gap-10">
        <section aria-labelledby="suite">
          <h2 id="suite" className="text-2xl">Et maintenant ?</h2>
          <ol className="mt-4 divide-y divide-line border-y border-line">
            <li className="py-4">Nous vérifions la disponibilité des articles et le délai de livraison.</li>
            <li className="py-4">Nous vous contactons par téléphone ou par e-mail pour confirmer la commande.</li>
            <li className="py-4">{receipt?.payment === "bank_transfer" ? PAYMENT_METHODS.bank_transfer.detail : "Vous réglez à la livraison, sauf si un autre mode a été convenu."}</li>
          </ol>
          {receipt && <p className="mt-5 text-steel">{receipt.mail === "accepted"
            ? <>Un récapitulatif part à l’adresse <b className="[overflow-wrap:anywhere]">{receipt.email}</b>.</>
            : "L’e-mail de confirmation n’a pas pu être envoyé. Notez votre numéro : la commande est bien enregistrée."}</p>}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/boutique" className="bouton bouton-plein">Retour à la boutique</Link>
            <a href={whatsapp(`Bonjour Ekwip, ma commande est la ${number}.`)} rel="noopener noreferrer" className="bouton bouton-contour">Une question sur WhatsApp</a>
          </div>
          <p className="mt-5 text-[15px] text-steel">Pour modifier la commande, écrivez à <a href={`mailto:${site.sales}?subject=${encodeURIComponent("Commande " + number)}`} className="lien">{site.sales}</a>.</p>
        </section>
        {receipt && (
          <section aria-labelledby="detail" className="panneau self-start bg-mist">
            <h2 id="detail" className="text-xl">Récapitulatif</h2>
            <ul className="my-4 divide-y divide-line border-y border-line text-[15px]">
              {receipt.lines.map((line, index) => <li key={index} className="flex justify-between gap-4 py-2.5"><span>{line.quantity} × {line.name}</span><span className="shrink-0 tabular-nums">{formatPrice(line.total)}</span></li>)}
            </ul>
            <TotalsTable totals={receipt.totals} />
          </section>
        )}
      </div>
    </div>
  )
}
