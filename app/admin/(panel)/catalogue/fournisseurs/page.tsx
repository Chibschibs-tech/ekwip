"use client"

import Link from "next/link"
import { useState } from "react"
import { adminFetch, messageOf, useAdminData } from "@/components/admin/api"
import { useNotice } from "@/components/admin/notice"
import { SettingsModal } from "@/components/admin/suppliers/settings"
import { formatDay, listName, plural } from "@/components/admin/suppliers/text"
import { UploadPanel } from "@/components/admin/suppliers/upload"
import { Badge, formatDate, Loading, PageTitle } from "@/components/admin/ui"
import { ROUNDINGS } from "@/lib/admin/suppliers/model"
import type { SupplierOverview, SupplierRun } from "@/lib/admin/suppliers/store"

export default function SuppliersPage() {
  const { data, error, reload } = useAdminData<SupplierOverview>("suppliers")
  const notice = useNotice()
  const [settings, setSettings] = useState(false)

  async function drop(run: SupplierRun) {
    if (!window.confirm("Abandonner cette préparation ? La boutique n’est pas modifiée.")) return
    try { await adminFetch("suppliers/runs/" + run.id, { method: "DELETE" }); notice("Préparation abandonnée."); reload() } catch (problem) { notice(messageOf(problem), true) }
  }
  const lists = data?.history.find(run => run.id === data.latest)?.lists ?? []
  return (
    <>
      <PageTitle title="Mise à jour fournisseurs" intro="Ajoutez les listes de prix de Joutech et de Disway, contrôlez les changements, puis appliquez-les. Rien ne change dans la boutique sans votre accord." />
      {!data ? <Loading error={error} retry={reload} /> : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.7fr_1fr]">
          <div className="min-w-0 space-y-6">
            {data.draft && (
              <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-navy p-5 text-white sm:px-7">
                <div><h2 className="text-xl">Une mise à jour attend votre contrôle</h2><p className="mt-1">Préparée le {formatDate(data.draft.createdAt, true)} · {data.draft.lists.filter(list => !list.carried).map(listName).join(", ")}</p></div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2"><Link href={"/admin/catalogue/fournisseurs/" + data.draft.id} className="bouton bouton-contour">Reprendre</Link>
                  <button type="button" onClick={() => drop(data.draft!)} className="min-h-[44px] underline underline-offset-4">Abandonner</button></div>
              </section>
            )}
            {data.rule.coefficient === null && <p role="alert" className="rounded-xl bg-[#fdf1d8] p-4 text-[#6b4400]">Indiquez d’abord le coefficient de vente dans « Règle de prix » : la boutique ne contient pas encore de quoi le mesurer.</p>}
            <UploadPanel data={data} />
            <History data={data} />
          </div>
          <aside className="space-y-6">
            <section className="panneau">
              <h2 className="text-xl">Règle de prix</h2>
              <dl className="mt-3 divide-y divide-line [&>div]:flex [&>div]:justify-between [&>div]:gap-4 [&>div]:py-2.5 [&_dd]:text-right [&_dd]:font-bold [&_dt]:text-steel">
                <div><dt>Vente = achat ×</dt><dd>{data.rule.coefficient?.toLocaleString("fr-FR", { maximumFractionDigits: 4 }) ?? "à définir"}</dd></div>
                {Object.keys(data.rule.categories).length > 0 && <div><dt>Exceptions</dt><dd>{plural(Object.keys(data.rule.categories).length, "catégorie")}</dd></div>}
                <div><dt>Arrondi</dt><dd>{ROUNDINGS[data.rule.rounding]}</dd></div>
                <div><dt>Alerte à partir de</dt><dd>{data.rule.threshold}&nbsp;%</dd></div>
              </dl>
              <button type="button" onClick={() => setSettings(true)} className="bouton bouton-contour mt-4 w-full">Modifier la règle</button>
            </section>
            <section className="panneau">
              <h2 className="text-xl">Listes en cours</h2>
              {lists.length === 0 ? <p className="mt-2 text-steel">Aucune liste appliquée pour le moment.</p> : (
                <ul className="mt-2 divide-y divide-line">{lists.map(list => <li key={list.id} className="py-2.5"><p className="font-display font-bold">{listName(list)}</p><p className="text-steel">Du {formatDay(list.date)} · {plural(list.count, "ligne")}</p></li>)}</ul>
              )}
              <p className="mt-3 text-[13px] text-steel">Un nouveau fichier remplace la liste du même contenu. Les autres listes restent valables. Si les deux fournisseurs ont un produit, le prix de Joutech est utilisé.</p>
            </section>
          </aside>
        </div>
      )}
      {settings && data && <SettingsModal rule={data.rule} onClose={() => setSettings(false)} onSaved={() => { setSettings(false); reload() }} />}
    </>
  )
}

function History({ data }: { data: SupplierOverview }) {
  return (
    <section className="panneau">
      <h2 className="text-xl">Journal des mises à jour</h2>
      {data.history.length === 0 ? <p className="mt-2 text-steel">Les mises à jour appliquées apparaîtront ici, avec les prix avant et après.</p> : (
        <ul className="mt-3 divide-y divide-line">
          {data.history.map(run => (
            <li key={run.id}>
              <Link href={"/admin/catalogue/fournisseurs/" + run.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3.5 hover:text-blue">
                <span className="min-w-0"><b className="font-display">{formatDate(run.appliedAt!, true)}</b><span className="block text-steel">{plural(Object.values(run.summary ?? {}).reduce((sum, count) => sum + count, 0), "ligne appliquée", "lignes appliquées")} · {run.lists.filter(list => !list.carried).map(listName).join(", ")}</span><span className="block text-[13px] text-steel">Par {run.appliedBy}</span></span>
                {run.status === "undone" ? <Badge tone="neutral">Annulée</Badge> : <Badge tone="good">Appliquée</Badge>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
