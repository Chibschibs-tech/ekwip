"use client"

import { useDeferredValue, useMemo, useRef, useState } from "react"
import { adminFetch, messageOf, useAdminData } from "@/components/admin/api"
import { SheetModal } from "@/components/admin/fiche-modal"
import { ABSENCE, label, SHEET_STATE } from "@/components/admin/labels"
import { useNotice } from "@/components/admin/notice"
import { writeSheet } from "@/components/admin/sheet"
import { Badge, formatDate, Loading, PageTitle, slim, TableBox } from "@/components/admin/ui"
import type { listSheets, SheetSummary } from "@/lib/admin/fiches"

const PAGE = 30
type Data = Awaited<ReturnType<typeof listSheets>>
type Batch = { done: number; proposed: number; absent: number; unchanged: number; failed: number; remaining: number; since: string }
type View = "ready" | "check" | "published" | "absent" | "refused" | "new"
type Run = { mode: string; done: number; total: number; proposed: number }

const VIEWS: Record<View, { name: string; empty: string; match: (item: SheetSummary) => boolean }> = {
  ready: { name: "À valider", empty: "Aucune fiche à valider.", match: item => item.state === "proposed" && !item.conflicts.length },
  check: { name: "À vérifier", empty: "Aucun écart avec les désignations du distributeur.", match: item => item.state === "proposed" && item.conflicts.length > 0 },
  published: { name: "Publiées", empty: "Aucune fiche publiée.", match: item => item.state === "published" },
  absent: { name: "Sans fiche", empty: "Aucun produit sans fiche.", match: item => item.state === "absent" },
  refused: { name: "Écartées", empty: "Aucune fiche écartée.", match: item => item.state === "refused" },
  new: { name: "À chercher", empty: "Tous les produits ont été cherchés.", match: item => item.state === "new" },
}
const plural = (count: number, one: string, many = one + "s") => `${count} ${count > 1 ? many : one}`

export default function SheetsPage() {
  const { data, error, reload } = useAdminData<Data>("fiches")
  const notice = useNotice()
  const [chosenView, setView] = useState<View | null>(null)
  const [category, setCategory] = useState("all")
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [open, setOpen] = useState<string | null>(null)
  const [run, setRun] = useState<Run | null>(null)
  const [working, setWorking] = useState(false)
  const stop = useRef(false)
  const text = useDeferredValue(query)

  const all = useMemo(() => {
    const terms = text.toLowerCase().split(/\s+/).filter(Boolean)
    return (data?.products ?? []).filter(item => (category === "all" || item.categoryId === category)
      && terms.every(term => `${item.name} ${item.sku} ${item.brand ?? ""} ${item.reference ?? ""}`.toLowerCase().includes(term)))
  }, [data, category, text])
  const counts = useMemo(() => Object.fromEntries(Object.entries(VIEWS).map(([key, { match }]) => [key, all.filter(match).length])) as Record<View, number>, [all])
  // Sans choix, l’écran s’ouvre sur ce qui attend une décision.
  const view = chosenView ?? (counts.ready ? "ready" : counts.check ? "check" : counts.published ? "published" : counts.absent ? "absent" : "new")
  const shown = useMemo(() => all.filter(VIEWS[view].match), [all, view])
  const pages = Math.max(1, Math.ceil(shown.length / PAGE))
  const current = Math.min(page, pages)
  const rows = shown.slice((current - 1) * PAGE, current * PAGE)
  const categories = useMemo(() => [...new Map((data?.products ?? []).map(item => [item.categoryId, item.category])).entries()], [data])
  const filter = (apply: () => void) => { apply(); setPage(1); setSelected(new Set()) }
  const toggle = (id: string) => { const next = new Set(selected); if (!next.delete(id)) next.add(id); setSelected(next) }

  async function search(mode: "new" | "absent" | "old") {
    stop.current = false
    let since: string | undefined
    const total = { done: 0, proposed: 0, failed: 0 }
    setRun({ mode, done: 0, total: 0, proposed: 0 })
    try {
      for (;;) {
        const part: Batch = await adminFetch<Batch>("fiches/recherche", { method: "POST", body: { mode, since } })
        since = part.since
        total.done += part.done; total.proposed += part.proposed; total.failed += part.failed
        setRun({ mode, done: total.done, total: total.done + part.remaining, proposed: total.proposed })
        if (!part.remaining || stop.current) break
        if (total.done % 50 < part.done) reload()
      }
      notice(total.done === 0 ? "Rien à chercher : tout est à jour." : `${plural(total.done, "produit cherché", "produits cherchés")}, ${plural(total.proposed, "fiche proposée", "fiches proposées")}${total.failed ? `, ${plural(total.failed, "échec passager", "échecs passagers")} à relancer` : ""}.`)
    } catch (problem) { notice(messageOf(problem) + " La recherche reprendra où elle s’est arrêtée.", true) }
    setRun(null)
    reload()
  }

  async function decide(action: "publish" | "refuse", ids: string[]) {
    setWorking(true)
    let done = 0, skipped = 0
    try {
      for (let start = 0; start < ids.length; start += 50) {
        const part = await adminFetch<{ done: number; skipped: number }>("fiches/decision", { method: "POST", body: { action, ids: ids.slice(start, start + 50) } })
        done += part.done; skipped += part.skipped
      }
      notice(`${plural(done, action === "publish" ? "fiche publiée" : "fiche écartée", action === "publish" ? "fiches publiées" : "fiches écartées")}${skipped ? `, ${skipped} à vérifier une par une` : ""}.`)
    } catch (problem) { notice(`${messageOf(problem)} ${done ? `${done} déjà traitées.` : ""}`, true) }
    setSelected(new Set())
    setWorking(false)
    reload()
  }

  function report() {
    const lines = (data?.products ?? []).filter(item => item.state === "absent" || (item.state === "proposed" || item.state === "published") && !item.photos.length)
    if (!lines.length) return notice("Tous les produits cherchés ont une fiche et une photo.")
    void writeSheet(lines.map(item => ({
      "SKU": item.sku, "Nom": item.name, "Catégorie": item.category, "Marque": item.brand ?? "", "Référence fabricant": item.reference ?? "",
      "Résultat": item.state === "absent" ? ABSENCE[item.reason ?? "missing"].name : "Fiche trouvée, sans photo",
    })), `ekwip-produits-sans-photo-${new Date().toISOString().slice(0, 10)}.xlsx`)
  }

  return (
    <>
      <PageTitle title="Compléter les fiches" intro="Photos et caractéristiques publiées par les fabricants dans Open Icecat. Rien n’apparaît dans la boutique avant votre accord, et ce que vous avez saisi à la main n’est jamais remplacé." />
      {!data ? <Loading error={error} retry={reload} /> : (
        <>
          <SearchPanel data={data} run={run} onSearch={search} onStop={() => { stop.current = true }} />

          <div role="group" aria-label="Filtrer par état" className="mt-6 flex flex-wrap gap-2">
            {(Object.entries(VIEWS) as [View, (typeof VIEWS)[View]][]).map(([key, { name }]) => (
              <button key={key} type="button" aria-pressed={view === key} onClick={() => filter(() => setView(key))}
                className={"bouton bouton-contour min-h-[44px] aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white " + slim.replace("min-h-[40px] ", "")}>
                {name} <span className="font-sans font-normal opacity-80">{counts[key]}</span>
              </button>
            ))}
          </div>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-[1.4fr_1fr]">
            <input type="search" value={query} onChange={event => filter(() => setQuery(event.target.value))} placeholder="Nom, référence, marque…" aria-label="Rechercher un produit" className="champ h-11" />
            <select value={category} onChange={event => filter(() => setCategory(event.target.value))} aria-label="Catégorie" className="champ h-11">
              <option value="all">Toutes les catégories</option>
              {categories.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </div>

          {view === "absent" && <AbsenceReport items={shown} onExport={report} />}

          {(view === "ready" || view === "check") && shown.length > 0 && (
            <div className="mt-4 flex min-h-[44px] flex-wrap items-center gap-2.5" aria-live="polite">
              {view === "check" && <p className="max-w-[80ch] text-steel">La fiche du fabricant et la désignation du distributeur ne disent pas la même chose. La désignation est conservée ; ouvrez chaque fiche pour décider.</p>}
              {view === "ready" && (selected.size ? (
                <>
                  <b className="font-display">{plural(selected.size, "sélectionné")}</b>
                  <button type="button" disabled={working} onClick={() => decide("publish", [...selected])} className={"bouton bouton-plein " + slim}>Publier la sélection</button>
                  <button type="button" disabled={working} onClick={() => decide("refuse", [...selected])} className={"bouton bouton-contour " + slim}>Écarter la sélection</button>
                  <button type="button" onClick={() => setSelected(new Set())} className="lien min-h-[40px] px-1 text-sm">Annuler</button>
                </>
              ) : (
                <>
                  <button type="button" disabled={working} onClick={() => window.confirm(`Publier ${plural(shown.length, "fiche")}${category === "all" ? "" : ` de la catégorie « ${categories.find(([id]) => id === category)?.[1]} »`} dans la boutique ?`) && decide("publish", shown.map(item => item.id))}
                    className={"bouton bouton-plein " + slim}>{working ? "Publication…" : `Publier ${shown.length > 1 ? `les ${shown.length} fiches` : "la fiche"}`}</button>
                  <button type="button" onClick={() => setSelected(new Set(rows.map(item => item.id)))} className="lien min-h-[40px] px-1 text-sm">Sélectionner la page</button>
                </>
              ))}
            </div>
          )}

          {rows.length === 0 ? <p className="panneau mt-4 text-steel">{VIEWS[view].empty}</p> : (
            <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-white">
              {rows.map(item => <SheetRow key={item.id} item={item} selectable={view === "ready"} checked={selected.has(item.id)} onToggle={() => toggle(item.id)} onOpen={() => setOpen(item.id)} />)}
            </ul>
          )}
          {pages > 1 && (
            <div className="mt-5 flex items-center justify-center gap-4">
              <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)} className={"bouton bouton-contour " + slim}>Précédent</button>
              <span>Page {current} sur {pages}</span>
              <button type="button" disabled={current === pages} onClick={() => setPage(current + 1)} className={"bouton bouton-contour " + slim}>Suivant</button>
            </div>
          )}
          {open && <SheetModal id={open} ready={!data.missing.length && !run} onClose={() => setOpen(null)} onChange={reload} />}
        </>
      )}
    </>
  )
}

function SearchPanel({ data, run, onSearch, onStop }: { data: Data; run: Run | null; onSearch: (mode: "new" | "absent" | "old") => void; onStop: () => void }) {
  const waiting = data.products.filter(item => item.state === "new" || (item.state === "absent" && item.reason === "error")).length
  const absent = data.products.filter(item => item.state === "absent").length
  const published = data.products.filter(item => item.online).length
  if (data.missing.length) {
    return (
      <section className="panneau border-l-4 border-l-[#c98a12]">
        <h2 className="text-xl">Accès Icecat à renseigner</h2>
        <p className="mt-1.5 max-w-[80ch]">La recherche demande un compte Open Icecat, gratuit, au nom d’Ekwip. Après l’inscription sur icecat.biz, copiez les deux jetons depuis votre profil, puis ajoutez dans Vercel, en Production :</p>
        <ul className="mt-3 flex flex-wrap gap-2">{data.missing.map(name => <li key={name} className="rounded-lg bg-mist px-3 py-1.5 font-mono text-sm">{name}</li>)}</ul>
        <p className="mt-3 text-[13px] text-steel">Redéployez ensuite le site. Les fiches déjà publiées ne sont pas concernées.</p>
      </section>
    )
  }
  const percent = run?.total ? Math.round((run.done / run.total) * 100) : 0
  return (
    <section className="panneau" aria-live="polite">
      {run ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p><b className="titre text-lg">Recherche en cours</b><span className="block text-steel">{run.total ? `${run.done} sur ${run.total}, ${plural(run.proposed, "fiche proposée", "fiches proposées")}` : "Premier lot…"}</span></p>
            <button type="button" onClick={onStop} className={"bouton bouton-contour " + slim}>Arrêter après ce lot</button>
          </div>
          <div role="progressbar" aria-label="Avancement" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="mt-4 h-2 overflow-hidden rounded-full bg-mist"><div className="h-full rounded-full bg-blue transition-[width]" style={{ width: percent + "%" }} /></div>
          <p className="mt-3 text-[13px] text-steel">Gardez cette page ouverte. Si elle se ferme, la recherche reprendra au même endroit.</p>
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
          <p><b className="titre text-lg">{waiting ? `${plural(waiting, "produit")} à chercher` : "Tous les produits ont été cherchés"}</b>
            <span className="block text-steel">{plural(published, "fiche publiée", "fiches publiées")} dans la boutique.{waiting > 0 && " Comptez quelques secondes par produit : les demandes sont espacées, comme le prévoit Icecat."}</span></p>
          <div className="flex flex-wrap gap-2.5">
            {waiting > 0 && <button type="button" onClick={() => onSearch("new")} className="bouton bouton-plein">Chercher les fiches</button>}
            {absent > 0 && <button type="button" onClick={() => onSearch("absent")} className="bouton bouton-contour">Chercher à nouveau les absentes</button>}
            {published > 0 && <button type="button" onClick={() => onSearch("old")} className="bouton bouton-contour">Actualiser les fiches de plus de 90 jours</button>}
          </div>
        </div>
      )}
    </section>
  )
}

const preview = (item: SheetSummary, id: string) => (item.state === "published" ? `/media/fiche/${id}/1` : `/api/admin/fiches/photo/${id}`)

function SheetRow({ item, selectable, checked, onToggle, onOpen }: { item: SheetSummary; selectable: boolean; checked: boolean; onToggle: () => void; onOpen: () => void }) {
  const state = label(SHEET_STATE, item.state)
  return (
    <li className="flex gap-3 p-4 sm:gap-4">
      {selectable && <label className="-m-2 grid h-11 w-9 shrink-0 cursor-pointer place-items-center"><input type="checkbox" checked={checked} onChange={onToggle} aria-label={"Sélectionner " + item.name} className="h-5 w-5 accent-[#13385c]" /></label>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {item.photos[0] ? <img src={preview(item, item.photos[0])} alt="" loading="lazy" className="h-[72px] w-[72px] shrink-0 rounded-lg border border-line bg-white object-contain p-1 sm:h-20 sm:w-20" />
        : <span title="Sans photo" className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-lg border border-dashed border-[#b1c3d4] text-center text-xs text-steel sm:h-20 sm:w-20">Sans<br />photo</span>}
      <div className="min-w-0 flex-1 lg:flex lg:items-start lg:justify-between lg:gap-6">
        <div className="min-w-0">
          <button type="button" onClick={onOpen} className="line-clamp-2 text-left font-display font-bold hover:text-blue">{item.name}</button>
          <p className="mt-0.5 text-[13px] text-steel [overflow-wrap:anywhere]">{[item.sku, item.brand, item.reference && "réf. " + item.reference].filter(Boolean).join(" · ")}</p>
          {item.title && item.state !== "absent" && <p className="mt-1.5 text-sm"><span className="text-steel">Fiche trouvée : </span>{item.title}</p>}
          {item.conflicts.length > 0 && <ul className="mt-2 space-y-1">{item.conflicts.map(conflict => (
            <li key={conflict.name} className="text-sm"><b className="font-display">{conflict.name}</b> : désignation {conflict.designation}, fabricant {conflict.source}</li>
          ))}</ul>}
          {item.values.length > 0 && item.state !== "absent" && <p className="mt-1.5 line-clamp-2 text-sm text-[#39516a]">{item.values.join(" · ")}</p>}
          {item.state === "absent" && <p className="mt-1.5 text-sm">{ABSENCE[item.reason ?? "missing"].name}{item.checkedAt && <span className="text-steel">, cherché le {formatDate(item.checkedAt)}</span>}</p>}
        </div>
        <div className="mt-3 flex shrink-0 flex-wrap items-center gap-2.5 lg:mt-0 lg:flex-col lg:items-end">
          {item.state === "proposed" ? <span className="text-[13px] text-steel">{plural(item.photos.length, "photo")}, {plural(item.details, "ligne")}</span> : <Badge tone={state.tone}>{state.name}</Badge>}
          {item.state === "proposed" && item.online && <Badge tone="info">Nouvelle version</Badge>}
          <button type="button" onClick={onOpen} className={"bouton bouton-contour " + slim}>{item.state === "proposed" ? "Vérifier" : "Ouvrir"}</button>
        </div>
      </div>
    </li>
  )
}

/** Ce qui manque, par marque : la suite dépend de la marque, pas du produit. */
function AbsenceReport({ items, onExport }: { items: SheetSummary[]; onExport: () => void }) {
  const reasons = Object.keys(ABSENCE).filter(reason => items.some(item => (item.reason ?? "missing") === reason)) as (keyof typeof ABSENCE)[]
  const brands = [...new Set(items.map(item => item.brand ?? "Sans marque"))]
    .map(name => ({ name, items: items.filter(item => (item.brand ?? "Sans marque") === name) })).sort((a, b) => b.items.length - a.items.length)
  if (!items.length) return null
  return (
    <section aria-labelledby="absences" className="mt-6">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div><h2 id="absences" className="text-xl">Pourquoi il manque une fiche</h2></div>
        <button type="button" onClick={onExport} className={"bouton bouton-contour " + slim}>Exporter la liste en Excel</button>
      </div>
      <TableBox>
        <thead><tr><th>Marque</th>{reasons.map(reason => <th key={reason} title={ABSENCE[reason].hint}>{ABSENCE[reason].short}</th>)}<th>Total</th></tr></thead>
        <tbody>{brands.map(brand => (
          <tr key={brand.name}><td className="font-display font-bold">{brand.name}</td>
            {reasons.map(reason => <td key={reason} className="tabular-nums">{brand.items.filter(item => (item.reason ?? "missing") === reason).length || <span className="text-steel">—</span>}</td>)}
            <td className="font-bold tabular-nums">{brand.items.length}</td></tr>
        ))}</tbody>
      </TableBox>
      <dl className="mt-3 grid gap-x-6 gap-y-1 text-[13px] text-steel lg:grid-cols-2">{reasons.map(reason => <div key={reason}><dt className="inline font-bold">{ABSENCE[reason].short} : </dt><dd className="inline">{ABSENCE[reason].hint}</dd></div>)}</dl>
    </section>
  )
}
