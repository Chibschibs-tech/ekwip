"use client"

import Link from "next/link"
import { useEffect } from "react"
import { site } from "@/lib/site"

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error) }, [error])
  return (
    <main className="shop cadre grid min-h-[70vh] content-center py-14">
      <h1 className="text-3xl lg:text-5xl">Cette page n’a pas pu s’afficher.</h1>
      <p className="mt-4 max-w-[58ch] text-steel">Réessayez dans un instant. Si le problème continue, appelez le <a href={"tel:" + site.phone} className="lien">{site.phoneLabel}</a> ou écrivez à <a href={"mailto:" + site.sales} className="lien">{site.sales}</a>.</p>
      <div className="mt-7 flex flex-wrap gap-3"><button type="button" onClick={reset} className="bouton bouton-plein">Réessayer</button><Link href="/" className="bouton bouton-contour">Retour à l’accueil</Link></div>
    </main>
  )
}
