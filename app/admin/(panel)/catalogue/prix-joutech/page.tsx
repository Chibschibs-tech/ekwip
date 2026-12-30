"use client"

import { ExternalLink } from "lucide-react"
import { useMemo, useState, type ReactNode } from "react"
import { adminFetch, messageOf, useAdminData } from "@/components/admin/api"
import { useNotice } from "@/components/admin/notice"
import { Badge, formatDate, Loading, PageTitle, SelectField } from "@/components/admin/ui"
import type { Field, Line } from "@/lib/admin/suivi-prix/compare"
import type { Progress } from "@/lib/admin/suivi-prix/run"
import type { Choice, State } from "@/lib/admin/suivi-prix/store"
import { formatPrice } from "@/lib/commerce"

const VIEWS = {
  decider: "Prix à décider", hausses: "Plus cher chez Joutech", baisses: "Moins cher chez Joutech",
  rupture: "En rupture chez Joutech", retour: "De retour chez Joutech",
  gardes: "Nos choix gardés", pareils: "Rien à changer", introuvables: "Introuvables chez Joutech",
} as const
type View = keyof typeof VIEWS
const GROUPS: [string, View[]][] = [["Prix", ["decider", "hausses", "baisses"]], ["Stock", ["rupture", "retour"]], ["Information", ["gardes", "pareils", "introuvables"]]]
type Data = State & { push: { url: string; key: string | null } }
const STEP = 60
const waits = (line: Line) => line.kind !== null && !line.kept
const stockWaits = (line: Line) => line.stockChange !== null && !line.stockKept
const TESTS: Record<Exclude<View, "introuvables">, (line: Line) => boolean> = {
  decider: waits, hausses: line => waits(line) && line.kind === "hausse", baisses: line => waits(line) && line.kind === "baisse",
  rupture: line => stockWaits(line) && line.stockChange === "rupture", retour: line => stockWaits(line) && line.stockChange === "retour",
  gardes: line => line.kept || line.stockKept && line.stockChange !== null, pareils: line => line.kind === null && line.stockChange === null,
}
const amount = (field: Field, count: number) => field === "prix" ? `${count} prix` : `${count} ${count > 1 ? "disponibilités" : "disponibilité"}`
/** Ce que l’écran a montré : si le prix ou le stock a bougé depuis, le serveur n’y touche pas. */
const choice = (field: Field, line: Line): Choice => field === "prix" ? { id: line.id, ours: line.ours, theirs: line.theirs! } : { id: line.id, ours: line.stock, theirs: Number(line.inStock) }

export default function JoutechPricesPage() {
  const { data, error, reload } = useAdminData<Data>("prix-joutech")
  return (
    <>
      <PageTitle title="Prix et stock Joutech" intro="Le site compare chaque jour les prix publics et le stock de Joutech à la boutique. Vous décidez pour chaque différence. Rien ne change sans votre accord." />
      {data ? <Board data={data} reload={reload} /> : <Loading error={error} retry={reload} />}
    </>
  )
}

function Board({ data, reload }: { data: Data; reload: () => void }) {
  const notice = useNotice()
  const [view, setView] = useState<View>("decider")
  const [search, setSearch] = useState("")
  const [shown, setShown] = useState(STEP)
  const [chosen, setChosen] = useState<Record<string, boolean>>({})
  const [progress, setProgress] = useState("")
  const [saving, setSaving] = useState(false)
  const busy = saving || progress !== ""

  const counts = useMemo(() => Object.fromEntries(Object.keys(VIEWS).map(key => [key, key === "introuvables" ? data.missing.length : data.lines.filter(TESTS[key as keyof typeof TESTS]).length])) as Record<View, number>, [data])
  const words = search.trim().toLowerCase()
  const has = (item: { name: string; sku: string; reference: string | null; brand: string | null }) => !words || [item.name, item.sku, item.reference, item.brand].join(" ").toLowerCase().includes(words)
  const lines = view === "introuvables" ? [] : data.lines.filter(line => TESTS[view](line) && has(line)).sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))
  const missing = view === "introuvables" ? data.missing.filter(has) : []
  // Un grand écart cache souvent une erreur : il se coche à la main.
  const field: Field = view === "rupture" || view === "retour" ? "stock" : "prix"
  const choosable = (line: Line) => view !== "gardes" && (field === "stock" ? line.stockChange !== null : line.kind !== null)
  const isOn = (line: Line) => choosable(line) && (chosen[line.id] ?? (field === "stock" || !line.large && !line.kept))
  const ready = lines.filter(isOn)
  const total = view === "introuvables" ? missing.length : lines.length

  async function read() {
    setProgress("début")
    try {
      for (;;) {
        const result = await adminFetch<Progress>("prix-joutech/lecture", { method: "POST" })
        if (result.state === "en cours") { setProgress(`page ${result.page} sur ${result.pages}`); continue }
        notice(result.state === "occupée" ? "Une lecture est déjà en cours. Rechargez la page dans quelques minutes." : result.problem ?? "Prix et stock de Joutech relus.", Boolean(result.problem) || result.state === "occupée")
        break
      }
    } catch (problem) { notice(messageOf(problem), true) }
    setProgress("")
    reload()
  }

  async function decide(action: "appliquer" | "garder", list: Line[]) {
    const what = list.length > 1 ? `${list.length} produits` : "1 produit"
    if (action === "appliquer" && !window.confirm(field === "prix" ? `Mettre le prix de Joutech sur ${what} de la boutique ?`
      : view === "rupture" ? `Rendre ${what} indisponible${list.length > 1 ? "s" : ""} à la commande ? La fiche reste dans la boutique, sur devis.` : `Remettre ${what} en vente ?`)) return
    setSaving(true)
    try {
      const { done, skipped } = await adminFetch<{ done: number; skipped: number }>("prix-joutech", { method: "POST", body: { action, field, items: list.map(line => choice(field, line)) } })
      const produits = done > 1 ? `${done} produits` : `${done} produit`
      notice(`${action === "appliquer" ? `${produits} mis à jour dans la boutique.` : `${produits} : votre choix est gardé jusqu’au prochain changement chez Joutech.`}${skipped ? ` ${skipped} laissé${skipped > 1 ? "s" : ""} de côté : la valeur a bougé entre-temps.` : ""}`, skipped > 0)
      setChosen({})
      reload()
    } catch (problem) { notice(messageOf(problem), true) }
    setSaving(false)
  }

  async function undo(batch: string) {
    if (!window.confirm("Annuler la dernière mise à jour et remettre les valeurs d’avant ?")) return
    setSaving(true)
    try {
      const { done } = await adminFetch<{ done: number }>("prix-joutech", { method: "POST", body: { action: "annuler", batch } })
      notice(done ? `${done > 1 ? `${done} produits remis` : "1 produit remis"} comme avant.` : "Rien à remettre : ces produits ont été modifiés depuis.")
      reload()
    } catch (problem) { notice(messageOf(problem), true) }
    setSaving(false)
  }

  const failed = data.reading?.problem
  return (
    <>
      <section className="panneau mb-6" aria-label="Dernière lecture">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>{data.run ? <>Dernière lecture complète : <strong>{formatDate(data.run.finishedAt!, true)}</strong>, {data.lines.length} de nos produits trouvés chez Joutech.</> : "Aucune lecture complète pour l’instant."}
            {data.pushedAt && <> Dernière modification reçue de Joutech : <strong>{formatDate(data.pushedAt, true)}</strong>.</>}</p>
          <button type="button" onClick={read} disabled={busy} className="bouton bouton-contour w-full sm:w-auto" aria-live="polite">{progress ? `Lecture, ${progress}…` : "Relire maintenant"}</button>
        </div>
        {progress && <p className="mt-2 text-sm text-steel">Gardez cette page ouverte : la lecture prend quelques minutes.</p>}
        {failed && <p role="alert" className="mt-3"><Badge tone="bad">Lecture impossible</Badge> {failed} {data.run && "Les valeurs ci-dessous datent de la lecture précédente."}</p>}
        {data.undo && (
          <p className="mt-3 text-sm text-steel">Dernière mise à jour : {amount(data.undo.field, data.undo.count)}, le {formatDate(data.undo.at, true)}. <button type="button" disabled={busy} onClick={() => undo(data.undo!.batch)} className="lien min-h-[44px]">Annuler cette mise à jour</button></p>
        )}
        <Connection push={data.push} active={data.pushedAt !== null} />
      </section>

      {(data.run || data.lines.length > 0) && (
        <>
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <SelectField label="Afficher" value={view} disabled={busy} onChange={event => { setView(event.target.value as View); setShown(STEP); setChosen({}) }} className="w-full sm:w-80">
              {GROUPS.map(([name, views]) => <optgroup key={name} label={name}>{views.map(key => <option key={key} value={key}>{VIEWS[key]} ({counts[key]})</option>)}</optgroup>)}
            </SelectField>
            <div className="w-full sm:w-72">
              <label htmlFor="chercher-prix" className="etiquette">Chercher un produit</label>
              <input id="chercher-prix" type="search" value={search} onChange={event => { setSearch(event.target.value); setShown(STEP) }} placeholder="Nom, marque ou référence" className="champ h-12" />
            </div>
          </div>

          {lines.some(choosable) && (
            <div className="sticky top-[62px] z-10 mb-4 grid grid-cols-2 items-center gap-2 rounded-xl border border-line bg-white p-2 sm:flex sm:flex-wrap sm:gap-3 sm:p-3 lg:top-0">
              <button type="button" disabled={busy || !ready.length} onClick={() => decide("appliquer", ready)} className="bouton bouton-plein px-2 sm:px-5">{!ready.length ? "Rien de coché" : view === "rupture" ? `Rendre indisponibles (${ready.length})` : view === "retour" ? `Remettre en vente (${ready.length})` : <span><span className="sr-only sm:not-sr-only">Mettre le </span><span className="max-sm:hidden">prix</span><span className="sm:hidden">Prix</span> Joutech ({ready.length})</span>}</button>
              <button type="button" disabled={busy || !ready.length} onClick={() => decide("garder", ready)} className="bouton bouton-contour px-2 sm:px-5">{view === "rupture" ? "Laisser en vente" : view === "retour" ? "Laisser indisponibles" : "Garder notre prix"}</button>
              <button type="button" disabled={busy} onClick={() => setChosen(list => ({ ...list, ...Object.fromEntries(lines.map(line => [line.id, !ready.length])) }))} className="lien col-span-2 min-h-[36px] justify-self-start px-1 text-sm sm:min-h-[44px]">{ready.length ? "Tout décocher" : "Tout cocher"}</button>
            </div>
          )}

          {!total && <p className="panneau">{words ? "Aucun produit ne correspond à cette recherche." : view === "decider" ? "Aucun prix à décider : la boutique suit Joutech." : field === "stock" ? "Aucune disponibilité à revoir." : "Aucun produit ici."}</p>}
          <ul className="space-y-2.5">
            {lines.slice(0, shown).map(line => (
              <li key={line.id} className="flex items-start gap-3 rounded-xl border border-line bg-white p-3 sm:p-4">
                {choosable(line) && <input type="checkbox" checked={isOn(line)} disabled={busy} onChange={event => { const on = event.target.checked; setChosen(list => ({ ...list, [line.id]: on })) }} aria-label={`Choisir ${line.name}`} className="mt-1 h-5 w-5 shrink-0 accent-[#13385c]" />}
                <div className="grid min-w-0 flex-1 gap-x-6 gap-y-2 md:grid-cols-[1fr_auto]">
                  <div className="min-w-0">
                    <p className="font-display font-bold leading-snug [overflow-wrap:anywhere]">{line.name}</p>
                    <p className="mt-0.5 text-sm text-steel [overflow-wrap:anywhere]">{line.reference} · {line.sku}</p>
                    <p className="mt-1 text-sm text-steel [overflow-wrap:anywhere]">Chez Joutech : <a href={line.url} target="_blank" rel="noopener noreferrer" className="lien">{line.theirName}<ExternalLink className="ml-1 inline h-3.5 w-3.5" aria-hidden="true" /></a></p>
                    <p className="mt-1.5 flex flex-wrap gap-1.5">
                      {line.large && line.kind && <Badge tone="wait">Grand écart, à vérifier</Badge>}
                      {!line.inStock && <Badge tone="bad">En rupture chez Joutech</Badge>}
                      {line.inStock && line.stockChange === "retour" && <Badge tone="good">De retour chez Joutech</Badge>}
                      {line.kept && <Badge tone="info">Notre prix gardé</Badge>}
                      {line.stockKept && line.stockChange && <Badge tone="info">Notre disponibilité gardée</Badge>}
                      {line.theirs === null && <Badge>Sans prix chez Joutech</Badge>}
                      {line.previous !== null && line.changedAt && <Badge>Avant le {formatDate(line.changedAt)} : {formatPrice(line.previous)}</Badge>}
                    </p>
                  </div>
                  <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-0.5 tabular-nums md:text-right">
                    <dt className="text-sm text-steel">Boutique</dt><dd>{formatPrice(line.ours)}</dd>
                    <dt className="text-sm text-steel">Joutech</dt><dd className="font-bold">{line.theirs === null ? "—" : formatPrice(line.theirs)}</dd>
                    {line.kind && <><dt className="text-sm text-steel">Écart</dt><dd className={line.kind === "hausse" ? "text-red-800" : "text-[#0c5a31]"}>{line.gap > 0 ? "+" : "−"}{Math.abs(line.gap).toFixed(1).replace(".", ",")} %</dd></>}
                  </dl>
                </div>
              </li>
            ))}
            {missing.slice(0, shown).map(item => (
              <li key={item.id} className="rounded-xl border border-line bg-white p-4">
                <p className="font-display font-bold leading-snug [overflow-wrap:anywhere]">{item.name}</p>
                <p className="mt-0.5 text-sm text-steel [overflow-wrap:anywhere]">{item.reference ?? "Sans référence"} · {item.sku} · {item.category ?? "Sans catégorie"}</p>
              </li>
            ))}
          </ul>
          {total > shown && <button type="button" onClick={() => setShown(count => count + STEP)} className="bouton bouton-contour mt-4 w-full sm:w-auto">Afficher la suite ({total - shown})</button>}
          <p className="mt-5 text-sm text-steel">Prix TTC. Le prix HT de la boutique est calculé à partir du prix de Joutech, avec une TVA de 20 %.</p>
        </>
      )}
    </>
  )
}

/** Ce que Joutech saisit dans sa boutique pour nous envoyer chaque changement de prix ou de stock. */
function Connection({ push, active }: { push: Data["push"]; active: boolean }) {
  const notice = useNotice()
  const [visible, setVisible] = useState(false)
  const copy = (value: string) => navigator.clipboard.writeText(value).then(() => notice("Copié."), () => notice("La copie n’a pas fonctionné. Sélectionnez le texte à la main.", true))
  const row = (label: string, content: ReactNode, value: string) => (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><dt className="w-full text-sm text-steel sm:w-36">{label}</dt><dd className="min-w-0 flex-1 [overflow-wrap:anywhere]">{content}</dd>
      <button type="button" onClick={() => copy(value)} className="lien min-h-[44px] text-sm" aria-label={`Copier : ${label}`}>Copier</button></div>
  )
  return (
    <details className="mt-3 border-t border-line pt-1">
      <summary className="flex min-h-[44px] cursor-pointer items-center gap-2 font-bold">Envoi automatique par Joutech <Badge tone={active ? "good" : "neutral"}>{active ? "Actif" : "Pas encore actif"}</Badge></summary>
      <p className="mt-1 max-w-[70ch] text-steel">Joutech crée deux « webhooks » dans WooCommerce (Réglages, Avancé, Webhooks), sujets « Produit mis à jour » et « Produit supprimé », avec cette adresse et cette clé. Chaque changement arrive alors ici tout seul.</p>
      <dl className="mt-2">
        {row("Adresse", push.url, push.url)}
        {push.key ? row("Clé secrète", visible ? push.key : <button type="button" onClick={() => setVisible(true)} className="lien min-h-[44px]">Afficher la clé</button>, push.key) : <p>La clé n’est pas disponible : SESSION_SECRET manque dans Vercel.</p>}
      </dl>
      <p className="mt-1 text-sm text-steel">Ne donnez cette clé qu’à Joutech.</p>
    </details>
  )
}
