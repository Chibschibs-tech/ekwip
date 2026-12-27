import type { Metadata } from "next"
import Link from "next/link"
import { Footer } from "@/components/shop/footer"
import { Header } from "@/components/shop/header"

export const metadata: Metadata = { title: "Page introuvable" }

export default function NotFound() {
  return (
    <div className="shop flex min-h-screen flex-col">
      <Header />
      <main className="cadre flex-1 py-14 lg:py-24">
        <p className="repere">Erreur 404</p>
        <h1 className="mt-5 text-[32px] lg:text-5xl">Cette page n’existe pas ou n’existe plus.</h1>
        <p className="mt-4 max-w-[58ch] text-steel lg:text-lg">Un produit retiré du catalogue garde parfois un ancien lien. Cherchez une référence, ou dites-nous ce qu’il vous faut.</p>
        <form action="/boutique" method="get" role="search" className="mt-7 flex max-w-xl gap-2">
          <input type="search" name="q" aria-label="Rechercher un produit" placeholder="Modèle, marque, référence" maxLength={100} className="champ h-12" />
          <button type="submit" className="bouton bouton-plein">Rechercher</button>
        </form>
        <ul className="mt-8 flex flex-wrap gap-x-7 gap-y-3">
          {[["Accueil", "/"], ["Boutique", "/boutique"], ["Location", "/location"], ["Nos expertises", "/expertises"], ["Contact", "/contact"]].map(([name, href]) => <li key={href}><Link href={href} className="lien">{name}</Link></li>)}
        </ul>
      </main>
      <Footer />
    </div>
  )
}
