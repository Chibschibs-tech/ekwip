"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { clearTagCookies, countClick, GA_ID, loadTags, measuring, META_ID, savedConsent, saveConsent, track, type Consent } from "@/lib/mesure"
import { rememberOrigin } from "@/lib/origine"

const contact = (href: string) => /^https:\/\/wa\.me\//.test(href) ? "whatsapp" : href.startsWith("tel:") ? "telephone" : href.startsWith("mailto:") ? "email" : null

/** Origine de la visite, clics de contact et choix des cookies. À placer une fois par page, jamais dans l’administration. */
export function Mesure() {
  const [asking, setAsking] = useState(false)
  useEffect(() => {
    rememberOrigin()
    function click(event: MouseEvent) {
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest("[data-cookies]")) return setAsking(true)
      const kind = contact(target?.closest<HTMLAnchorElement>("a[href]")?.href ?? "")
      if (!kind) return
      if (kind !== "email") countClick(kind)
      track({ type: kind })
    }
    document.addEventListener("click", click, true)
    const choice = measuring ? savedConsent() : null
    if (choice) loadTags(choice)
    // Après l’affichage de la page : la question ne retarde pas la lecture.
    const wait = measuring && !choice ? setTimeout(() => setAsking(true), 800) : undefined
    return () => { document.removeEventListener("click", click, true); clearTimeout(wait) }
  }, [])
  return asking ? <CookieChoice onClose={() => setAsking(false)} /> : null
}

function CookieChoice({ onClose }: { onClose: () => void }) {
  const [detail, setDetail] = useState(false)
  const [consent, setConsent] = useState<Consent>(() => savedConsent() ?? { mesure: false, publicite: false })
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (savedConsent()) title.current?.focus() }, [])

  function choose(next: Consent) {
    const before = savedConsent()
    saveConsent(next)
    onClose()
    if (before && ((before.mesure && !next.mesure) || (before.publicite && !next.publicite))) {
      // Un outil déjà chargé ne se retire pas de la page : on efface ses cookies et on recharge.
      clearTagCookies()
      location.reload()
    } else loadTags(next)
  }
  const button = "min-h-[46px] flex-1 rounded-[9px] border border-navy px-4 py-2 font-display text-[15px] font-bold text-navy hover:bg-mist"
  const options = [
    ...(GA_ID ? [{ key: "mesure" as const, name: "Mesure d’audience", text: "Google Analytics compte les visites et les demandes." }] : []),
    ...(META_ID || GA_ID ? [{ key: "publicite" as const, name: "Publicité", text: [GA_ID && "Google", META_ID && "Meta (Facebook, Instagram)"].filter(Boolean).join(" et ") + " mesurent nos annonces et peuvent les adapter à vos visites." }] : []),
  ]
  return (
    <section aria-labelledby="cookies" className="fixed inset-x-3 bottom-3 z-50 max-h-[85vh] overflow-y-auto rounded-xl border border-line bg-white p-5 font-sans text-[15px] leading-normal text-ink shadow-[0_18px_50px_rgba(16,42,67,.28)] sm:left-auto sm:right-6 sm:bottom-6 sm:w-[430px]">
      <h2 ref={title} id="cookies" tabIndex={-1} className="font-display text-lg font-bold text-navy outline-none">Acceptez-vous nos cookies de mesure ?</h2>
      <p className="mt-2 text-steel">Ils nous disent quelles pages et quelles annonces sont utiles. Le site fonctionne de la même façon si vous refusez. <Link href="/politique-confidentialite" className="underline underline-offset-2">En savoir plus</Link></p>
      {detail && (
        <div className="mt-3 space-y-3 border-t border-line pt-3">
          {options.map(option => (
            <label key={option.key} className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" checked={consent[option.key]} onChange={event => setConsent({ ...consent, [option.key]: event.target.checked })} className="mt-0.5 h-5 w-5 shrink-0 accent-[#13385c]" />
              <span><b className="font-display">{option.name}</b><span className="block text-[14px] text-steel">{option.text}</span></span>
            </label>
          ))}
        </div>
      )}
      <div className="mt-4 flex gap-2.5">
        <button type="button" className={button} onClick={() => choose({ mesure: false, publicite: false })}>Tout refuser</button>
        <button type="button" className={button} onClick={() => choose({ mesure: true, publicite: true })}>Tout accepter</button>
      </div>
      <button type="button" className="mt-2 min-h-[44px] w-full text-[15px] text-navy underline underline-offset-4" onClick={() => (detail ? choose(consent) : setDetail(true))}>{detail ? "Enregistrer mes choix" : "Choisir"}</button>
    </section>
  )
}
