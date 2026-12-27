import Link from "next/link"
import { rentoRequest } from "@/lib/catalogue/rento"

/** Alternative à l’achat. Aucun loyer n’est affiché : il dépend du modèle, de la durée et des services. */
export function RentoOffer({ items, className = "" }: { items: { name: string; sku: string; quantity: number }[]; className?: string }) {
  const units = items.reduce((sum, item) => sum + item.quantity, 0)
  return (
    <aside aria-label="Ekwip Location" className={"rounded-2xl border border-[#b9d0e4] bg-mist p-4 sm:p-5 " + className}>
      <p className="titre text-lg text-navy">{units > 1 ? "Préférez-vous louer ce matériel ?" : "Préférez-vous le louer ?"}</p>
      <p className="mt-1.5 text-[15px] text-steel">
        Avec Ekwip Location, vous payez {units > 1 ? "ces équipements" : "cet équipement"} au mois et Ekwip organise la maintenance et le renouvellement. Le devis précise le loyer, la durée et la disponibilité.
      </p>
      <div className="mt-3.5 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Link href={rentoRequest(items)} prefetch={false} className="bouton bouton-contour min-h-[44px] bg-white py-2 text-[15px]">Demander un loyer</Link>
        <Link href="/location#comparateur" className="lien text-[15px]">Comparer achat et location</Link>
      </div>
    </aside>
  )
}
