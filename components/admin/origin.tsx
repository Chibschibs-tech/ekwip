import { TableBox } from "@/components/admin/ui"
import type { AdminOrigin, Dashboard } from "@/lib/admin/sales"
import { formatPrice } from "@/lib/commerce"

/** Origine d’une demande ou d’une commande, en une ligne. */
export function OriginNote({ origin }: { origin: AdminOrigin }) {
  if (!origin) return null
  const details = [origin.campaign && `campagne « ${origin.campaign} »`, origin.term && `mot-clé « ${origin.term} »`,
    origin.channel === "Autre site" && origin.referrer, origin.page && `arrivée sur ${origin.page}`].filter(Boolean)
  return <p className="mt-3 text-[14px] text-steel [overflow-wrap:anywhere]"><b className="font-display text-ink">Origine : {origin.channel}</b>{details.length > 0 && <> · {details.join(" · ")}</>}</p>
}

/** D’où viennent les demandes : le tableau qui dit où mettre le prochain budget. */
export function OriginReport({ lines }: { lines: Dashboard["origins"] }) {
  return (
    <section aria-labelledby="origines" className="mt-6">
      <h2 id="origines" className="text-xl">D’où viennent les demandes</h2>
      <p className="mb-3 mt-1 max-w-[80ch] text-[13px] text-steel">90 derniers jours. Une demande est « gagnée » quand vous lui donnez cet état. Les clics sont comptés sans identifier le visiteur : un clic n’est pas toujours un message ou un appel.</p>
      {lines.length === 0 ? <p className="panneau text-steel">Les premières demandes apparaîtront ici.</p> : (
        <TableBox>
          <thead><tr><th>Canal</th><th>Campagne</th><th>Demandes</th><th>Gagnées</th><th>Commandes</th><th>Commandé HT</th><th>Clics WhatsApp</th><th>Clics téléphone</th></tr></thead>
          <tbody>
            {lines.map(line => (
              <tr key={line.channel + line.campaign} className="tabular-nums">
                <td className="whitespace-nowrap"><b className="font-display">{line.channel}</b></td><td>{line.campaign || <span className="text-steel">Aucune</span>}</td>
                <td>{line.requests}</td><td>{line.won}</td><td>{line.orders}</td><td className="whitespace-nowrap">{line.amount ? formatPrice(line.amount) : "0"}</td><td>{line.whatsapp}</td><td>{line.telephone}</td>
              </tr>
            ))}
          </tbody>
        </TableBox>
      )}
    </section>
  )
}
