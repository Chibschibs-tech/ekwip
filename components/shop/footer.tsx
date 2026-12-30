import Link from "next/link"
import { measuring } from "@/lib/mesure"
import { site, whatsapp } from "@/lib/site"

const columns = [
  { title: "Équipement", links: [["Boutique", "/boutique"], ["Marques", "/marques"], ["Location Rento", "/rento"], ["Devis pour entreprise", "/devis-informatique"], ["Ma liste de besoins", "/ma-liste-besoins"], ["Espace client", "/portail-client"]] },
  { title: "Ekwip", links: [["Nos expertises", "/expertises"], ["Notre méthode", "/methode"], ["Cas d’usage", "/cas-d-usage"], ["À propos", "/a-propos"]] },
]

export function Footer() {
  return (
    <footer className="mt-auto border-t border-line text-sm text-steel">
      <div className="cadre">
        <div className="grid grid-cols-2 gap-x-6 gap-y-9 py-12 lg:grid-cols-[1.3fr_1fr_1fr_1fr] lg:py-16">
          <div className="col-span-2 lg:col-span-1">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/logo-ekwip.webp" alt="Ekwip" width={115} height={36} loading="lazy" className="mb-4 h-auto w-[100px]" />
            <p>Conseil, matériel et ingénierie digitale<br />Casablanca, Maroc</p>
          </div>
          {columns.map(column => (
            <div key={column.title}>
              <p className="titre mb-3 text-base text-ink">{column.title}</p>
              <ul className="space-y-1">
                {column.links.map(([name, href]) => <li key={href}><Link href={href} className="inline-block py-1 hover:text-blue hover:underline">{name}</Link></li>)}
              </ul>
            </div>
          ))}
          <div className="col-span-2 sm:col-span-1">
            <p className="titre mb-3 text-base text-ink">Contact</p>
            <ul className="space-y-1">
              <li><a href={"mailto:" + site.sales} className="inline-block py-1 hover:text-blue hover:underline">{site.sales}</a></li>
              <li><a href={"tel:" + site.phone} className="inline-block py-1 hover:text-blue hover:underline">{site.phoneLabel}</a></li>
              <li><a href={whatsapp()} rel="noopener noreferrer" className="inline-block py-1 hover:text-blue hover:underline">WhatsApp</a></li>
              <li className="py-1">30 Bd Rahal El Meskini, Casablanca</li>
            </ul>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-line py-6 text-[13px]">
          <span className="w-full sm:mr-auto sm:w-auto">© {new Date().getFullYear()} {site.legalName}</span>
          <Link href="/conditions-de-commande" className="hover:text-blue hover:underline">Conditions de commande</Link>
          <Link href="/mentions-legales" className="hover:text-blue hover:underline">Mentions légales</Link>
          <Link href="/politique-confidentialite" className="hover:text-blue hover:underline">Confidentialité</Link>
          {measuring && <button type="button" data-cookies className="hover:text-blue hover:underline">Mes cookies</button>}
        </div>
      </div>
    </footer>
  )
}
