import Link from "next/link"
import { site, whatsapp } from "@/lib/site"

/** Affiché quand la base ne répond pas : le visiteur garde un moyen de commander. */
export function Unavailable() {
  return (
    <section className="cadre py-16 lg:py-24">
      <p className="repere">Boutique</p>
      <h1 className="mt-5 text-3xl lg:text-5xl">Le catalogue ne répond pas pour le moment.</h1>
      <p className="mt-4 max-w-[58ch] text-steel">Rechargez la page dans un instant, ou envoyez-nous directement votre besoin : modèle, quantité et ville de livraison.</p>
      <div className="mt-7 flex flex-wrap gap-3">
        <Link href="/contact?sujet=achat" className="bouton bouton-plein">Demander un devis</Link>
        <a href={whatsapp()} rel="noopener noreferrer" className="bouton bouton-contour">Écrire sur WhatsApp</a>
        <a href={"tel:" + site.phone} className="bouton bouton-contour">{site.phoneLabel}</a>
      </div>
    </section>
  )
}
