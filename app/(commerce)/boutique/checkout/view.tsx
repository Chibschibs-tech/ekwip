"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState, type FormEvent } from "react"
import { TotalsTable } from "@/components/shop/cart-lines"
import { cart, useHydrated, usePricedCart } from "@/components/shop/cart-store"
import { Field, formText, TextField, Trap } from "@/components/shop/fields"
import { formatPrice, PAYMENT_METHODS, type PaymentMethod, type PricedCart } from "@/lib/commerce"
import { track } from "@/lib/mesure"
import { currentOrigin } from "@/lib/origine"
import { site } from "@/lib/site"

export const RECEIPT_KEY = "ekwip_commande"

export function CheckoutView() {
  const router = useRouter()
  const hydrated = useHydrated()
  const { items, view, confirmed, failed, blocked, retry } = usePricedCart()
  const [otherBilling, setOtherBilling] = useState(false)
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [problem, setProblem] = useState("")
  const alert = useRef<HTMLParagraphElement>(null)
  const token = useRef<string | undefined>(undefined)

  function show(message: string) {
    setProblem(message)
    requestAnimationFrame(() => alert.current?.focus())
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending || done || !confirmed) return
    const data = new FormData(event.currentTarget)
    const place = (prefix: string) => ({
      address: formText(data, prefix + "address"), city: formText(data, prefix + "city"), postalCode: formText(data, prefix + "postalCode"),
    })
    setSending(true)
    setProblem("")
    token.current ??= window.crypto?.randomUUID?.()
    try {
      const response = await fetch("/api/orders", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: token.current, website: formText(data, "website"),
          name: formText(data, "name"), email: formText(data, "email"), phone: formText(data, "phone"),
          company: formText(data, "company"), ice: formText(data, "ice"),
          delivery: place(""), billing: otherBilling ? place("billing-") : null,
          payment: formText(data, "payment"), notes: formText(data, "notes"), accepted: data.get("accepted") === "on",
          items: view.lines.map(({ id, quantity }) => ({ id, quantity })), expectedTotal: view.totals.total,
          origine: currentOrigin(),
        }),
      })
      const result = await response.json().catch(() => ({}))
      if (response.ok && result.orderNumber) {
        try {
          sessionStorage.setItem(RECEIPT_KEY, JSON.stringify({
            orderNumber: result.orderNumber, mail: result.mail, totals: result.totals, payment: formText(data, "payment"),
            email: formText(data, "email"), lines: view.lines.map(({ name, quantity, total }) => ({ name, quantity, total })),
          }))
        } catch { /* la page de confirmation affiche alors seulement le numéro */ }
        track({ type: "commande", id: result.orderNumber, value: view.totals.subtotal, items: view.lines.map(({ id, name, price, quantity }) => ({ id, name, price, quantity })) })
        setDone(true)
        router.push("/boutique/confirmation?commande=" + encodeURIComponent(result.orderNumber))
        cart.clear()
        return
      }
      if (response.status === 409 && result.cart) { cart.sync(result.cart as PricedCart); retry() }
      token.current = undefined
      show(result.error || "La commande n’a pas pu être enregistrée. Votre panier est conservé.")
    } catch {
      // Le même identifiant est réutilisé au prochain essai : une commande déjà reçue ne sera pas créée deux fois.
      show("La connexion a été interrompue. Vérifiez votre réseau, puis confirmez à nouveau : une commande déjà reçue ne sera pas enregistrée deux fois.")
    }
    setSending(false)
  }

  if (done) return <div className="cadre min-h-[60vh] py-12"><p role="status" className="titre text-2xl">Commande enregistrée. Ouverture du récapitulatif…</p></div>
  if (!hydrated) return <div className="cadre min-h-[60vh] py-9"><h1 className="text-3xl lg:text-5xl">Commander</h1><p className="mt-4 text-steel">Chargement de votre panier…</p></div>
  if (items.length === 0) {
    return (
      <div className="cadre min-h-[60vh] py-12">
        <h1 className="text-3xl lg:text-5xl">Votre panier est vide.</h1>
        <Link href="/boutique" className="bouton bouton-plein mt-6">Parcourir la boutique</Link>
      </div>
    )
  }

  return (
    <div className="cadre py-7 lg:py-12">
      <Link href="/boutique/panier" className="lien text-[15px]">Retour au panier</Link>
      <h1 className="mt-3 text-3xl lg:text-5xl">Commander</h1>
      <p className="mt-2 max-w-[60ch] text-steel">Aucun paiement en ligne. Nous vérifions la disponibilité et le délai, puis nous vous confirmons la commande.</p>

      <form onSubmit={submit} onChange={() => { token.current = undefined }} className="mt-7 grid gap-7 lg:mt-9 lg:grid-cols-[1fr_380px] lg:gap-10">
        <div className="space-y-6">
          <fieldset className="panneau">
            <legend className="float-left mb-4 w-full font-display text-xl font-bold">Vos coordonnées</legend>
            <div className="clear-both grid gap-4 sm:grid-cols-2">
              <Field label="Nom et prénom" name="name" autoComplete="name" minLength={2} maxLength={120} />
              <Field label="Téléphone" name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={50} pattern="[0-9 +.\(\)\-]{9,}" title="Au moins 9 chiffres" placeholder="06 12 34 56 78" />
              <Field label="Adresse e-mail" name="email" type="email" autoComplete="email" maxLength={254} placeholder="vous@entreprise.ma" className="sm:col-span-2" />
              <Field label="Entreprise" optional name="company" autoComplete="organization" maxLength={160} />
              <Field label="ICE" optional name="ice" inputMode="numeric" pattern="\s*(\d\s*){15}" maxLength={24} title="15 chiffres" hint="15 chiffres, pour votre facture." />
            </div>
          </fieldset>

          <fieldset className="panneau">
            <legend className="float-left mb-4 w-full font-display text-xl font-bold">Livraison</legend>
            <div className="clear-both grid gap-4 sm:grid-cols-[1fr_160px]">
              <Field label="Adresse" name="address" autoComplete="street-address" minLength={5} maxLength={300} className="sm:col-span-2" />
              <Field label="Ville" name="city" autoComplete="address-level2" minLength={2} maxLength={100} />
              <Field label="Code postal" optional name="postalCode" autoComplete="postal-code" inputMode="numeric" maxLength={20} />
            </div>
            <label className="mt-5 flex min-h-[44px] cursor-pointer items-center gap-3 text-[15px]">
              <input type="checkbox" checked={otherBilling} onChange={event => setOtherBilling(event.target.checked)} className="h-5 w-5 shrink-0 accent-[#13385c]" />
              Facturer à une autre adresse
            </label>
            {otherBilling && (
              <div className="mt-3 grid gap-4 border-t border-line pt-5 sm:grid-cols-[1fr_160px]">
                <Field label="Adresse de facturation" name="billing-address" autoComplete="billing street-address" minLength={5} maxLength={300} className="sm:col-span-2" />
                <Field label="Ville de facturation" name="billing-city" autoComplete="billing address-level2" minLength={2} maxLength={100} />
                <Field label="Code postal" optional name="billing-postalCode" autoComplete="billing postal-code" inputMode="numeric" maxLength={20} />
              </div>
            )}
          </fieldset>

          <fieldset className="panneau">
            <legend className="float-left mb-4 w-full font-display text-xl font-bold">Règlement</legend>
            <div className="clear-both space-y-3">
              {(Object.entries(PAYMENT_METHODS) as [PaymentMethod, { label: string; detail: string }][]).map(([value, method], index) => (
                <label key={value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#b1c3d4] p-4 has-[:checked]:border-navy has-[:checked]:bg-mist has-[:checked]:ring-1 has-[:checked]:ring-navy">
                  <input type="radio" name="payment" value={value} defaultChecked={index === 0} required className="mt-1 h-[18px] w-[18px] shrink-0 accent-[#13385c]" />
                  <span><b className="font-display">{method.label}</b><span className="block text-[15px] text-steel">{method.detail}</span></span>
                </label>
              ))}
            </div>
            <div className="mt-5"><TextField label="Précisions pour la livraison ou la facture" optional name="notes" maxLength={2000} rows={3} /></div>
          </fieldset>
          <Trap />
        </div>

        <section aria-labelledby="recap" className="panneau bg-mist lg:sticky lg:top-[106px] lg:self-start">
          <h2 id="recap" className="text-xl">Votre commande</h2>
          <ul className="my-4 divide-y divide-line border-y border-line text-[15px]">
            {view.lines.map(line => (
              <li key={line.id} className="flex justify-between gap-4 py-2.5">
                <span className="min-w-0"><span className="line-clamp-2">{line.name}</span><span className="text-steel">Quantité : {line.quantity}</span></span>
                <span className="shrink-0 tabular-nums">{formatPrice(line.total)}</span>
              </li>
            ))}
          </ul>
          <TotalsTable totals={view.totals} pending={!confirmed && !failed} />
          <label className="mt-5 flex cursor-pointer items-start gap-3 text-[15px]">
            <input type="checkbox" name="accepted" required className="mt-0.5 h-5 w-5 shrink-0 accent-[#13385c]" />
            <span>J’accepte les <Link href="/conditions-de-commande" target="_blank" className="lien font-sans font-normal">conditions de commande</Link> et la <Link href="/politique-confidentialite" target="_blank" className="lien font-sans font-normal">politique de confidentialité</Link>.</span>
          </label>
          {problem && <p ref={alert} tabIndex={-1} role="alert" className="mt-4 rounded-lg border-l-4 border-red-700 bg-white p-3 text-[15px]">{problem} <a href={"mailto:" + site.sales} className="lien">Écrire à Ekwip</a></p>}
          {failed && <p role="alert" className="mt-4 text-sm text-red-800">Les prix n’ont pas pu être vérifiés. <button type="button" onClick={retry} className="lien">Réessayer</button></p>}
          {blocked && <p role="status" className="mt-4 text-sm text-red-800">Un article n’est plus disponible à la commande. <Link href="/boutique/panier" className="lien">Modifier mon panier</Link></p>}
          <button type="submit" disabled={sending || !confirmed || blocked} className="bouton bouton-plein mt-5 w-full">
            {sending ? "Enregistrement…" : "Confirmer la commande"}
          </button>
        </section>
      </form>
    </div>
  )
}
