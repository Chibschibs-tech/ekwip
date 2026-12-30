"use client"

import { CheckCircle2 } from "lucide-react"
import Link from "next/link"
import { useRef, useState, type FormEvent } from "react"
import { CartLines } from "@/components/shop/cart-lines"
import { cart, useHydrated, usePricedCart } from "@/components/shop/cart-store"
import { Field, formText, TextField, Trap } from "@/components/shop/fields"
import { formatPrice, lineTotal } from "@/lib/commerce"
import { track } from "@/lib/mesure"
import { currentOrigin } from "@/lib/origine"
import { site } from "@/lib/site"

export function NeedsListView() {
  const hydrated = useHydrated()
  const { items, count, view } = usePricedCart()
  const [saved, setSaved] = useState<{ id: string; mail: string } | null>(null)
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState("")
  const alert = useRef<HTMLParagraphElement>(null)
  const token = useRef<string | undefined>(undefined)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending) return
    const data = new FormData(event.currentTarget)
    setSending(true)
    setProblem("")
    token.current ??= window.crypto?.randomUUID?.()
    let message = "Enregistrement non confirmé. Votre liste est conservée, vous pouvez réessayer."
    try {
      const response = await fetch("/api/quote-requests", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: token.current, website: formText(data, "website"), name: formText(data, "name"), email: formText(data, "email"),
          company: formText(data, "company"), phone: formText(data, "phone"), message: formText(data, "message"),
          items: items.map(item => ({ productId: item.id, productName: item.name.slice(0, 255), sku: item.sku, quantity: item.quantity })),
          origine: currentOrigin(),
        }),
      })
      const result = await response.json()
      if (response.ok && result.success && result.id) {
        token.current = undefined
        setSaved(result)
        track({ type: "demande", sujet: "devis" })
        cart.clear()
        window.scrollTo(0, 0)
        return
      }
      message = result.error || message
      token.current = undefined
    } catch { /* message par défaut */ } finally {
      setSending(false)
    }
    setProblem(message)
    requestAnimationFrame(() => alert.current?.focus())
  }

  if (saved) {
    return (
      <div className="cadre min-h-[60vh] py-12 lg:py-20">
        <CheckCircle2 className="h-11 w-11 text-[#14804a]" strokeWidth={1.6} aria-hidden="true" />
        <h1 className="mt-5 text-3xl lg:text-5xl">Votre demande de devis est enregistrée.</h1>
        <p className="mt-3 text-lg" role="status">Référence : <strong className="font-display">{saved.id}</strong></p>
        <p className="mt-3 max-w-[60ch] text-steel">{saved.mail === "accepted"
          ? "Nous vérifions les références et les quantités, puis nous vous adressons une proposition. Vous pouvez compléter la demande en répondant à l’e-mail de confirmation."
          : <>L’e-mail de confirmation n’a pas pu être envoyé. Conservez cette référence ou <a className="lien" href={`mailto:${site.sales}?subject=${encodeURIComponent("Suivi du devis " + saved.id)}`}>écrivez-nous</a>.</>}</p>
        <Link href="/boutique" className="bouton bouton-plein mt-7">Retour à la boutique</Link>
      </div>
    )
  }

  const subtotal = view.lines.reduce((sum, line) => sum + lineTotal(line.price, line.quantity), 0)
  return (
    <div className="cadre py-7 lg:py-12">
      <h1 className="text-3xl lg:text-5xl">Ma liste de besoins</h1>
      <p className="mt-3 max-w-[62ch] text-steel">Regroupez vos équipements et recevez une seule proposition, avec les prix, les disponibilités et les services convenus.</p>
      {!hydrated ? <p className="mt-6 min-h-[40vh] text-steel">Chargement de votre liste…</p> : items.length === 0 ? (
        <div className="panneau mt-7 max-w-3xl bg-mist">
          <p className="titre text-xl">Votre liste est vide.</p>
          <p className="mt-2 text-steel">Ajoutez des produits depuis la boutique, ou décrivez directement votre besoin si vous n’avez pas de référence précise.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/boutique" className="bouton bouton-plein">Parcourir la boutique</Link>
            <Link href="/contact?sujet=achat" className="bouton bouton-contour">Décrire mon besoin</Link>
          </div>
        </div>
      ) : (
        <div className="mt-7 grid gap-7 lg:mt-9 lg:grid-cols-[1fr_440px] lg:gap-10">
          <section aria-labelledby="articles" className="panneau self-start">
            <h2 id="articles" className="mb-5 text-xl">{count} article{count > 1 ? "s" : ""}</h2>
            <CartLines view={view} items={items} />
            <p className="mt-2 flex flex-wrap justify-between gap-2 border-t border-line pt-4"><span className="text-steel">Total indicatif, prix du catalogue</span><b className="font-display tabular-nums">{formatPrice(subtotal)} HT</b></p>
          </section>
          <form onSubmit={submit} onChange={() => { token.current = undefined }} className="panneau self-start bg-mist">
            <h2 className="mb-5 text-xl">Recevoir mon devis</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <Field label="Nom et prénom" name="name" autoComplete="name" minLength={2} maxLength={120} />
              <Field label="Adresse e-mail" name="email" type="email" autoComplete="email" maxLength={254} placeholder="vous@entreprise.ma" />
              <Field label="Entreprise" name="company" autoComplete="organization" maxLength={160} />
              <Field label="Téléphone" optional name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={50} />
            </div>
            <div className="mt-4"><TextField label="Votre message" optional name="message" maxLength={4000} placeholder="Ville de livraison, date souhaitée, configuration, services…" /></div>
            <Trap />
            {problem && <p ref={alert} tabIndex={-1} role="alert" className="mt-4 rounded-lg border-l-4 border-red-700 bg-white p-3 text-[15px]">{problem} <a className="lien" href={"mailto:" + site.sales}>Écrire à Ekwip</a></p>}
            <button type="submit" disabled={sending} className="bouton bouton-plein mt-5 w-full">{sending ? "Envoi en cours…" : "Envoyer ma demande"}</button>
            <p className="mt-3 text-[13px] text-steel">Ekwip utilise ces informations pour traiter votre demande. <Link href="/politique-confidentialite" className="underline">Confidentialité</Link></p>
          </form>
        </div>
      )}
    </div>
  )
}
