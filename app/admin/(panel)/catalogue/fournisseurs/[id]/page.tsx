"use client"

import { ArrowLeft } from "lucide-react"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { useState } from "react"
import { adminFetch, messageOf, useAdminData } from "@/components/admin/api"
import { useNotice } from "@/components/admin/notice"
import { ItemRow, type Choice } from "@/components/admin/suppliers/row"
import { compact, formatDay, listName, plural } from "@/components/admin/suppliers/text"
import { Badge, formatDate, Loading, Modal, PageTitle } from "@/components/admin/ui"
import { formText } from "@/components/shop/fields"
import { KIND_IDS, KINDS, type Kind } from "@/lib/admin/suppliers/model"
import type { DecisionInput } from "@/lib/admin/suppliers/schemas"
import type { RunItem, RunView } from "@/lib/admin/suppliers/store"

type Group = Kind | "moinscher" | "garde"
const EXTRA = {
  moinscher: { name: "Moins cher chez Disway", help: "Le prix de Joutech est utilisé. Choisissez l’autre prix ligne par ligne si vous le préférez." },
  garde: { name: "Laissés tels quels", help: "Ces produits ont été modifiés après la mise à jour : l’annulation n’y a pas touché." },
}
const SECTIONS = { ready: "Prêt à appliquer", decide: "À décider", info: "Pour information" } as const
const infoOf = (group: Group) => (group in EXTRA ? EXTRA[group as keyof typeof EXTRA] : KINDS[group as Kind])

export default function RunPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const notice = useNotice()
  const params = useSearchParams()
  const chosen = params.get("groupe") as Group | null, query = params.get("q") ?? "", page = Number(params.get("page")) || 1
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  // Sans groupe choisi, le premier groupe non vide est affiché à côté du sommaire (seulement le sommaire sur téléphone).
  const [fallback, setFallback] = useState<Group | null>(null)
  const group = chosen ?? fallback
  const { data, error, reload, setData } = useAdminData<RunView>(`suppliers/runs/${id}?` + new URLSearchParams({ ...(group ? { groupe: group } : {}), q: query, page: String(page) }))
  const categories = useAdminData<Choice[]>("categories"), brands = useAdminData<Choice[]>("brands")
  if (data && !group) { const first = KIND_IDS.find(kind => data.groups[kind]?.count); if (first) setFallback(first) }

  const go = (change: { groupe?: Group | null; q?: string; page?: number }) => {
    const next = { groupe: chosen, q: query, page: 1, ...change }
    if (change.groupe !== undefined) next.q = ""
    const search = new URLSearchParams({ ...(next.groupe ? { groupe: next.groupe } : {}), ...(next.q ? { q: next.q } : {}), ...(next.page > 1 ? { page: String(next.page) } : {}) }).toString()
    router.push(`/admin/catalogue/fournisseurs/${id}${search ? "?" + search : ""}`, { scroll: change.q === undefined })
  }
  async function act(work: () => Promise<unknown>, message?: string) {
    setBusy(true)
    try { await work(); if (message) notice(message); reload(); return true } catch (problem) { notice(messageOf(problem), true); reload(); return false } finally { setBusy(false) }
  }
  const decide = (decision: DecisionInput, message?: string) => act(() => adminFetch("suppliers/runs/" + id, { method: "PUT", body: decision }), message)

  /** La case réagit tout de suite ; elle revient en arrière si le serveur refuse. */
  function toggle(item: RunItem, selected: boolean) {
    const step = selected ? 1 : -1
    const shift = (sign: number) => setData(view => ({
      ...view, items: view.items.map(row => (row.key === item.key ? { ...row, selected: sign > 0 ? selected : !selected } : row)), total: { ...view.total, selected: view.total.selected + step * sign },
      groups: { ...view.groups, [item.kind]: { ...view.groups[item.kind]!, selected: view.groups[item.kind]!.selected + step * sign } },
    }))
    shift(1)
    adminFetch("suppliers/runs/" + id, { method: "PUT", body: { action: "select", keys: [item.key], selected } satisfies DecisionInput }).catch(problem => { shift(-1); notice(messageOf(problem), true) })
  }

  if (!data) return <><Back /><Loading error={error} retry={reload} /></>
  const { run, groups, items, total } = data
  const draft = run.status === "draft"
  const applicable = KIND_IDS.filter(kind => kind !== "rapprochement" && (groups[kind]?.selected ?? 0) > 0)
  const count = applicable.reduce((sum, kind) => sum + groups[kind]!.selected, 0)

  async function apply() {
    const done = await act(async () => {
      const result = await adminFetch<{ changed: number; created: number }>(`suppliers/runs/${id}/apply`, { method: "POST", body: { comparedAt: run.comparedAt, count } })
      notice([result.changed > 0 && plural(result.changed, "produit mis à jour", "produits mis à jour"), result.created > 0 && plural(result.created, "brouillon créé", "brouillons créés")].filter(Boolean).join(", ") + ".")
    })
    setConfirming(false)
    if (done) { setFallback(null); router.replace("/admin/catalogue/fournisseurs/" + id) }
  }
  async function undo() {
    if (!window.confirm("Annuler cette mise à jour ? Les prix, coûts et disponibilités d’avant seront remis. Les produits modifiés depuis seront laissés tels quels.")) return
    await act(async () => {
      const result = await adminFetch<{ restored: number; removed: number; kept: number }>(`suppliers/runs/${id}/undo`, { method: "POST" })
      notice([plural(result.restored, "produit rétabli", "produits rétablis"), result.removed > 0 && plural(result.removed, "brouillon retiré", "brouillons retirés"), result.kept > 0 && plural(result.kept, "laissé tel quel", "laissés tels quels")].filter(Boolean).join(", ") + ".")
    })
  }
  async function again() {
    setBusy(true)
    try { router.push("/admin/catalogue/fournisseurs/" + (await adminFetch<{ id: string }>("suppliers/runs", { method: "POST", body: { lists: run.lists.map(list => list.id) } })).id) } catch (problem) { notice(messageOf(problem), true) }
    setBusy(false)
  }
  async function drop() {
    if (!window.confirm("Abandonner cette préparation ? La boutique n’est pas modifiée.")) return
    try { await adminFetch("suppliers/runs/" + id, { method: "DELETE" }); router.push("/admin/catalogue/fournisseurs") } catch (problem) { notice(messageOf(problem), true) }
  }

  const visible = (Object.keys(SECTIONS) as (keyof typeof SECTIONS)[]).map(section => ({ section, kinds: KIND_IDS.filter(kind => KINDS[kind].section === section && groups[kind]?.count) as Group[] }))
  if (groups.moinscher?.count) visible[2].kinds.unshift("moinscher")
  if (groups.garde?.count) visible[1].kinds.unshift("garde")

  return (
    <div className={draft ? "pb-28" : ""}>
      <div className={chosen ? "hidden lg:block" : ""}>
        <Back />
        <PageTitle title={draft ? "Contrôler la mise à jour" : "Mise à jour du " + formatDate(run.appliedAt!)}
          intro={draft ? "Rien n’est encore modifié. Décochez ce que vous ne voulez pas, décidez du reste, puis appliquez."
            : run.status === "applied" ? `Appliquée le ${formatDate(run.appliedAt!, true)} par ${run.appliedBy}.` : `Appliquée le ${formatDate(run.appliedAt!, true)}, annulée le ${formatDate(run.undoneAt!, true)} par ${run.undoneBy}.`}>
          {draft && <button type="button" disabled={busy} onClick={() => act(() => adminFetch(`suppliers/runs/${id}/compare`, { method: "POST" }), "Comparaison refaite. Vos réponses sont gardées.")} className={"bouton bouton-contour " + compact}>Refaire la comparaison</button>}
          {draft && <button type="button" disabled={busy} onClick={drop} className="min-h-[44px] px-2 text-sm text-red-800 underline underline-offset-4">Abandonner</button>}
          {run.canUndo && <button type="button" disabled={busy} onClick={undo} className="bouton border border-red-800 bg-white text-red-800 hover:bg-[#fbe3e1]">Annuler cette mise à jour</button>}
          {run.status === "undone" && <button type="button" disabled={busy} onClick={again} className="bouton bouton-contour">Recommencer avec les mêmes listes</button>}
        </PageTitle>
        <ul aria-label="Listes utilisées" className="-mt-2 mb-6 flex flex-wrap gap-2">
          {run.lists.map(list => <li key={list.id}><Badge tone={list.carried ? "neutral" : "info"}>{listName(list)}, {formatDay(list.date)}{list.carried && " (liste précédente)"}</Badge></li>)}
        </ul>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[270px_minmax(0,1fr)] lg:items-start">
        <nav aria-label="Groupes de lignes" className={(chosen ? "hidden lg:block" : "") + " space-y-5 lg:sticky lg:top-6"}>
          {visible.filter(({ kinds }) => kinds.length).map(({ section, kinds }) => (
            <div key={section}>
              <p id={"section-" + section} className="px-1 pb-1.5 text-[13px] text-steel">{draft ? SECTIONS[section] : section === "info" ? SECTIONS.info : section === "decide" ? "Après votre accord" : "Changements courants"}</p>
              <ul aria-labelledby={"section-" + section} className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
                {kinds.map(kind => {
                  const { count: size, selected } = groups[kind]!, waiting = draft && section === "decide" && kind !== "nouveau" && selected < size
                  return (
                    <li key={kind}>
                      <button type="button" onClick={() => go({ groupe: kind })} aria-current={group === kind ? "true" : undefined}
                        className="flex min-h-[52px] w-full items-center justify-between gap-3 px-3.5 py-2 text-left hover:bg-mist lg:aria-[current=true]:bg-navy lg:aria-[current=true]:text-white">
                        <span className="font-display font-bold leading-tight">{infoOf(kind).name}</span>
                        <span className="shrink-0 text-right text-[13px] leading-tight"><b className={"text-[15px] tabular-nums " + (waiting && group !== kind ? "text-[#8a5a00]" : "")}>{size.toLocaleString("fr-FR")}</b>{draft && selected > 0 && kind !== "moinscher" && <span className="block opacity-80">{selected === size && size > 1 ? "toutes cochées" : selected.toLocaleString("fr-FR") + (selected > 1 ? " cochées" : " cochée")}</span>}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        {group && (
          <section className={(chosen ? "" : "hidden lg:block") + " min-w-0"} aria-labelledby="groupe">
            <button type="button" onClick={() => go({ groupe: null })} className="mb-1 inline-flex min-h-[44px] items-center gap-2 text-steel lg:hidden"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Tous les groupes</button>
            <h2 id="groupe" className="text-2xl">{infoOf(group).name}</h2>
            <p className="mt-1 max-w-[70ch] text-steel">{infoOf(group).help}{group === "ecart" && ` Seuil : ${run.rule.threshold}\u00a0%.`}</p>
            <form key={group + query} onSubmit={event => { event.preventDefault(); go({ q: formText(new FormData(event.currentTarget), "q") }) }} role="search" className="mt-4 flex gap-2">
              <input type="search" name="q" defaultValue={query} onChange={event => { if (!event.target.value && query) go({ q: "" }) }} placeholder="Nom, référence, feuille…" aria-label="Rechercher dans ce groupe" className="champ h-11 max-w-md" />
              <button type="submit" className={"bouton bouton-contour " + compact}>Chercher</button>
            </form>
            <div className="mt-3 flex min-h-[44px] flex-wrap items-center gap-x-5 gap-y-1" aria-live="polite">
              <p className="text-steel">{plural(total.count, "ligne")}{query && ` pour « ${query} »`}{draft && total.selectable > 0 && group !== "moinscher" && `, ${total.selected.toLocaleString("fr-FR")} cochée${total.selected > 1 ? "s" : ""}`}</p>
              {draft && group !== "moinscher" && total.selected < total.selectable && <button type="button" disabled={busy} onClick={() => decide({ action: "select-all", selected: true, kind: group, query })} className="lien min-h-[44px]">Tout cocher ({total.selectable.toLocaleString("fr-FR")})</button>}
              {draft && group !== "moinscher" && total.selected > 0 && <button type="button" disabled={busy} onClick={() => decide({ action: "select-all", selected: false, kind: group, query })} className="lien min-h-[44px]">Tout décocher</button>}
              {draft && group === "rapprochement" && (groups.rapprochement?.selected ?? 0) > 0 && <button type="button" disabled={busy} onClick={() => decide({ action: "link", keys: null, same: true }, "Rapprochements enregistrés.")} className={"bouton bouton-plein " + compact}>Confirmer les {groups.rapprochement!.selected} cochées</button>}
            </div>
            {items.length === 0 ? <p className="panneau mt-2 text-steel">{query ? "Aucune ligne ne correspond à cette recherche." : "Plus rien à traiter dans ce groupe."}</p> : (
              <ul className={"mt-2 divide-y divide-line rounded-2xl border border-line bg-white " + (busy ? "opacity-60" : "")}>
                {items.map(item => <ItemRow key={item.key} item={item} draft={draft} busy={busy} categories={categories.data ?? []} brands={brands.data ?? []} onSelect={selected => toggle(item, selected)} onDecide={decision => void decide(decision)}
                  onLock={locked => void act(() => adminFetch("suppliers/locks/" + item.productId, { method: "PUT", body: { locked } }), locked ? "Prix verrouillé : les mises à jour ne le changeront plus." : "Prix déverrouillé : il suivra de nouveau la règle.")} />)}
              </ul>
            )}
            {data.pages > 1 && (
              <div className="mt-5 flex items-center justify-center gap-4">
                <button type="button" disabled={data.page === 1} onClick={() => go({ page: data.page - 1 })} className={"bouton bouton-contour " + compact}>Précédent</button>
                <span>Page {data.page} sur {data.pages}</span>
                <button type="button" disabled={data.page === data.pages} onClick={() => go({ page: data.page + 1 })} className={"bouton bouton-contour " + compact}>Suivant</button>
              </div>
            )}
          </section>
        )}
      </div>

      {draft && (
        <div className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white px-4 py-3 lg:left-[250px] lg:px-9">
          <div className="flex items-center justify-between gap-4">
            <p className="leading-tight"><b className="font-display">{plural(count, "ligne cochée", "lignes cochées")}</b><span className="hidden text-steel sm:inline"> · La boutique n’a pas encore changé.</span></p>
            <button type="button" disabled={busy || count === 0} onClick={() => setConfirming(true)} className="bouton bouton-plein">Appliquer…</button>
          </div>
        </div>
      )}
      {confirming && (
        <Modal title="Appliquer à la boutique ?" onClose={() => setConfirming(false)}>
          <ul className="divide-y divide-line border-y border-line">
            {applicable.map(kind => <li key={kind} className="flex justify-between gap-4 py-2.5"><span>{KINDS[kind].name}</span><b className="tabular-nums">{groups[kind]!.selected.toLocaleString("fr-FR")}</b></li>)}
          </ul>
          <p className="mt-4 text-steel">Les nouveaux prix sont visibles aussitôt dans la boutique. Les anciens sont gardés dans le journal : vous pourrez annuler cette mise à jour.</p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={apply} className="bouton bouton-plein">{busy ? "Application…" : `Appliquer ${plural(count, "ligne")}`}</button>
            <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="bouton bouton-contour">Revenir au contrôle</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

const Back = () => <Link href="/admin/catalogue/fournisseurs" className="mb-3 inline-flex min-h-[44px] items-center gap-2 text-steel hover:text-blue"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Mise à jour fournisseurs</Link>
