"use client"

import { ExternalLink } from "lucide-react"
import { useMemo, useState } from "react"
import { adminFetch, messageOf, useAdminData } from "@/components/admin/api"
import { useNotice } from "@/components/admin/notice"
import { Badge, Loading, SelectField } from "@/components/admin/ui"
import type { BrandPhoto, listBrandPhotos } from "@/lib/admin/photos/marques"

type Data = Awaited<ReturnType<typeof listBrandPhotos>>
const BATCH = 3
const articles = (count: number) => `${count} article${count > 1 ? "s" : ""}`

/** Photos relevées chez les marques : on regarde, on décoche ce qui ne va pas, on publie. */
export function BrandPhotos({ onDone }: { onDone: () => void }) {
  const { data, error, reload } = useAdminData<Data>("photos/marques")
  const notice = useNotice()
  const [brand, setBrand] = useState("")
  const [chosen, setChosen] = useState<Record<string, boolean>>({})
  const [progress, setProgress] = useState("")
  const items = useMemo(() => data?.items ?? [], [data])
  const brands = useMemo(() => [...new Set(items.map(item => item.source))].map(name => ({ name, left: items.filter(item => item.source === name && !item.existing).length })), [items])
  if (!data) return <Loading error={error} retry={reload} />
  const waiting = items.filter(item => !item.existing)
  if (!waiting.length) return items.length ? <p className="panneau mb-6">Les photos trouvées chez les marques sont publiées : {articles(items.length)}.</p> : null

  // Une marque entièrement publiée quitte la liste : on revient alors à toutes les marques.
  const current = waiting.some(item => item.source === brand) ? brand : ""
  const shown = waiting.filter(item => !current || item.source === current)
  const isOn = (item: BrandPhoto) => chosen[item.sku] ?? true
  const ready = shown.filter(isOn)
  const busy = progress !== ""

  async function publish() {
    if (!window.confirm(`Publier les photos de ${articles(ready.length)} dans la boutique ?`)) return
    let done = 0
    const problems: string[] = []
    for (let start = 0; start < ready.length; start += BATCH) {
      const part = ready.slice(start, start + BATCH)
      setProgress(`${Math.min(start + BATCH, ready.length)} sur ${ready.length}`)
      try {
        const result = await adminFetch<{ done: number; skipped: number; refused: string[] }>("photos/marques", { method: "POST", body: { skus: part.map(item => item.sku), replace: false } })
        done += result.done
        problems.push(...result.refused.map(sku => part.find(item => item.sku === sku)?.reference ?? sku))
      } catch (problem) {
        problems.push(messageOf(problem))
        if (!done) break
      }
    }
    setProgress("")
    notice([done ? `${articles(done)} avec ${done > 1 ? "leurs" : "ses"} photos dans la boutique.` : "Aucune photo publiée.", problems.length ? `Photo non récupérée : ${problems.slice(0, 5).join(", ")}${problems.length > 5 ? ` et ${problems.length - 5} autres` : ""}.` : ""].filter(Boolean).join(" "), problems.length > 0)
    reload()
    onDone()
  }

  return (
    <section aria-labelledby="chez-les-marques" className="panneau mb-6">
      <h2 id="chez-les-marques" className="text-xl">Photos trouvées chez les marques</h2>
      <p className="mt-1 max-w-[80ch] text-steel">Relevées sur le site de la marque, à la page de la référence. Décochez ce qui ne correspond pas, puis publiez. L’adresse d’origine est gardée avec chaque photo.</p>
      <div className="mt-4 flex flex-wrap items-end gap-3">
        <SelectField label="Marque" value={current} onChange={event => setBrand(event.target.value)} disabled={busy} className="w-full sm:w-64">
          <option value="">Toutes ({waiting.length})</option>
          {brands.filter(item => item.left).map(item => <option key={item.name} value={item.name}>{item.name} ({item.left})</option>)}
        </SelectField>
        <button type="button" onClick={publish} disabled={busy || !ready.length} className="bouton bouton-plein w-full sm:w-auto" aria-live="polite">{busy ? `Publication, ${progress}…` : ready.length ? `Publier ${articles(ready.length)}` : "Aucun article coché"}</button>
        <button type="button" disabled={busy} onClick={() => setChosen(list => ({ ...list, ...Object.fromEntries(shown.map(item => [item.sku, !ready.length])) }))} className="lien min-h-[44px] text-sm">{ready.length ? "Tout décocher" : "Tout cocher"}</button>
      </div>
      <ul className="mt-5 grid max-h-[70vh] gap-3 overflow-y-auto overscroll-contain sm:grid-cols-2 xl:grid-cols-3">
        {shown.map(item => (
          <li key={item.sku} className={"flex flex-col rounded-xl border border-line bg-white p-3" + (isOn(item) ? "" : " opacity-60")}>
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" checked={isOn(item)} disabled={busy} onChange={event => setChosen(list => ({ ...list, [item.sku]: event.target.checked }))} className="mt-0.5 h-5 w-5 shrink-0 accent-[#13385c]" />
              <span className="min-w-0">
                <span className="line-clamp-2 font-display font-bold">{item.name}</span>
                <span className="block text-[13px] text-steel [overflow-wrap:anywhere]">réf. {item.reference}</span>
              </span>
            </label>
            <ul className="mt-3 flex gap-2">
              {item.photos.map((photo, position) => (
                <li key={photo} className="h-[84px] w-[84px] overflow-hidden rounded-lg border border-line bg-white p-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo} alt={`${item.name}, photo ${position + 1}`} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-contain" />
                </li>
              ))}
            </ul>
            <div className="mt-auto flex items-center justify-between gap-2 pt-2">
              <Badge>{item.source}</Badge>
              <a href={item.page} target="_blank" rel="noreferrer" className="lien inline-flex min-h-[44px] items-center gap-1.5 text-sm">Page de la marque<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /></a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
