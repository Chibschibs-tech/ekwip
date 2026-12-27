import type { PublishedSheet } from "@/lib/catalogue/fiche"

const OPEN = 2
const LICENCE = "https://iceclog.com/open-content-license-opl/"

/** Fiche technique du fabricant par thème. Le navigateur gère l’ouverture : aucun script. */
export function TechnicalSheet({ sheet }: { sheet: PublishedSheet }) {
  const date = new Date(sheet.publishedAt)
  return (
    <div className="mt-8">
      <h3 className="text-xl">Détail par thème</h3>
      <div className="mt-3 border-y border-line">
        {sheet.groups.map((group, index) => (
          <details key={group.name} open={index < OPEN} className="group border-b border-line last:border-b-0">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 py-3 font-display font-bold hover:text-blue [&::-webkit-details-marker]:hidden">
              {group.name}
              <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 shrink-0 text-steel transition-transform group-open:rotate-180" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m6 9 6 6 6-6" /></svg>
            </summary>
            <dl className="pb-4 text-[15px]">
              {group.items.map(([name, value]) => (
                <div key={name} className="grid gap-x-6 py-1.5 min-[480px]:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
                  <dt className="text-steel">{name}</dt><dd className="[overflow-wrap:anywhere]">{value}</dd>
                </div>
              ))}
            </dl>
          </details>
        ))}
      </div>
      {/* Mentions exigées par la licence Open Content d’Icecat : droits, absence de garantie, modifications datées, lien vers la licence. */}
      <p className="mt-4 max-w-[80ch] text-[13px] leading-relaxed text-steel">
        Photos et fiche technique : <a href="https://icecat.biz" rel="noopener noreferrer nofollow" className="underline underline-offset-2 hover:text-blue">Open Icecat</a>. <span lang="en">Database Right data-sheet {date.getFullYear()} Icecat. All rights reserved.</span>{" "}
        Contenu sélectionné, mis en forme et photos redimensionnées par Ekwip le {new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Africa/Casablanca" }).format(date)}. Il est fourni « <span lang="en">AS IS</span> », en l’état et sans garantie d’aucune sorte,
        selon la <a href={LICENCE} rel="noopener noreferrer nofollow license" className="underline underline-offset-2 hover:text-blue">licence Open Content d’Icecat</a>.
      </p>
    </div>
  )
}
