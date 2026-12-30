"use client"

import { CheckCircle2 } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { Field, formText, TextField, Trap } from "@/components/shop/fields"
import { track } from "@/lib/mesure"
import { currentOrigin } from "@/lib/origine"
import { site } from "@/lib/site"

const FAMILIES = ["PC portables", "PC de bureau", "Écrans", "Imprimantes", "Encres et toners", "Réseau et Wi-Fi", "Serveurs", "Onduleurs", "Logiciels", "Autre"]

/** Demande courte pour les visiteurs venus d’une annonce : elle arrive dans l’administration avec les autres demandes. */
export function QuoteForm() {
  const [saved, setSaved] = useState<{ id: string; mail: string } | null>(null)
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState("")
  const alert = useRef<HTMLParagraphElement>(null)
  const thanks = useRef<HTMLHeadingElement>(null)
  // La confirmation est plus courte que le formulaire : sans cela, elle resterait au-dessus de l’écran.
  useEffect(() => {
    thanks.current?.scrollIntoView({ block: "center" })
    thanks.current?.focus({ preventScroll: true })
  }, [saved])
  const token = useRef<string | undefined>(undefined)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending) return
    const data = new FormData(event.currentTarget)
    const chosen = data.getAll("famille").map(String)
    const count = formText(data, "nombre"), details = formText(data, "details")
    if (!chosen.length && !details) return fail("Choisissez au moins un type de matériel ou décrivez votre besoin.")
    setSending(true)
    setProblem("")
    token.current ??= window.crypto?.randomUUID?.()
    let message = "Enregistrement non confirmé. Vérifiez votre connexion, puis réessayez."
    try {
      const response = await fetch("/api/contact", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: token.current, website: formText(data, "website"), topic: "achat",
          name: formText(data, "name"), email: formText(data, "email"), company: formText(data, "company"), phone: formText(data, "phone"),
          message: [chosen.length && "Matériel : " + chosen.join(", "), count && "Nombre d’appareils : " + count, "Ville de livraison : " + formText(data, "ville"), details].filter(Boolean).join("\n"),
          origine: currentOrigin(),
        }),
      })
      const result = await response.json()
      if (response.ok && result.success && result.id) {
        setSaved(result)
        track({ type: "demande", sujet: "devis entreprise" })
        return
      }
      message = result.error || message
      token.current = undefined
    } catch { /* message par défaut ; le même identifiant sert au prochain essai */ } finally { setSending(false) }
    fail(message)
  }
  function fail(text: string) {
    setProblem(text)
    requestAnimationFrame(() => alert.current?.focus())
  }

  if (saved) {
    return (
      <div role="status" className="panneau self-start bg-white">
        <CheckCircle2 className="h-10 w-10 text-[#14804a]" strokeWidth={1.6} aria-hidden="true" />
        <h2 ref={thanks} tabIndex={-1} className="mt-4 text-2xl outline-none">Votre demande est enregistrée.</h2>
        <p className="mt-2">Référence : <strong className="font-display">{saved.id}</strong></p>
        <p className="mt-2 text-steel">{saved.mail === "accepted" ? "Vous pouvez la compléter en répondant à l’e-mail de confirmation."
          : <>L’e-mail de confirmation n’a pas pu partir. Conservez cette référence ou <a className="lien" href={`mailto:${site.sales}?subject=${encodeURIComponent("Suivi de ma demande " + saved.id)}`}>écrivez-nous</a>.</>}</p>
        <Link href="/boutique" className="bouton bouton-contour mt-6">Voir la boutique</Link>
      </div>
    )
  }
  return (
    <form onSubmit={submit} onChange={() => { token.current = undefined }} aria-labelledby="demande" className="panneau self-start bg-white">
      <h2 id="demande" className="text-2xl">Votre demande</h2>
      <fieldset className="mt-4">
        <legend className="etiquette">Quel matériel ?</legend>
        <div className="flex flex-wrap gap-2">
          {FAMILIES.map(name => (
            <label key={name} className="flex min-h-[44px] cursor-pointer items-center rounded-lg border border-[#b1c3d4] px-3.5 text-[15px] hover:border-blue has-[:checked]:border-navy has-[:checked]:bg-navy has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue">
              <input type="checkbox" name="famille" value={name} className="sr-only" />{name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Nombre d’appareils" optional name="nombre" type="number" inputMode="numeric" min={1} max={9999} />
        <Field label="Ville de livraison" name="ville" autoComplete="address-level2" minLength={2} maxLength={100} />
        <Field label="Nom et prénom" name="name" autoComplete="name" minLength={2} maxLength={120} />
        <Field label="Entreprise" name="company" autoComplete="organization" minLength={2} maxLength={160} />
        <Field label="Téléphone" name="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={50} pattern="[0-9 +.\(\)\-]{9,}" title="Au moins 9 chiffres" placeholder="06 12 34 56 78" />
        <Field label="Adresse e-mail" name="email" type="email" autoComplete="email" maxLength={254} placeholder="vous@entreprise.ma" />
      </div>
      <div className="mt-4"><TextField label="Modèles, usages, date souhaitée" optional name="details" maxLength={3000} rows={3} /></div>
      <Trap />
      {problem && <p ref={alert} tabIndex={-1} role="alert" className="mt-4 rounded-lg border-l-4 border-red-700 bg-mist p-3 text-[15px]">{problem}</p>}
      <button type="submit" disabled={sending} className="bouton bouton-plein mt-5 w-full">{sending ? "Envoi en cours…" : "Recevoir mon devis"}</button>
      <p className="mt-3 text-[13px] text-steel">Ekwip utilise ces informations pour traiter votre demande. <Link href="/politique-confidentialite" className="underline">Confidentialité</Link></p>
    </form>
  )
}
