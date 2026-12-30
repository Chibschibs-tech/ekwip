"use client"

import { useMemo, useState } from "react"
import { adminFetch, messageOf, useAdminData } from "@/components/admin/api"
import { label, REQUEST_STATUS } from "@/components/admin/labels"
import { useNotice } from "@/components/admin/notice"
import { OriginNote } from "@/components/admin/origin"
import { Badge, formatDate, Loading, PageTitle, slim } from "@/components/admin/ui"
import type { AdminRequest } from "@/lib/admin/sales"
import { formatPrice } from "@/lib/commerce"

export default function RequestsPage() {
  const { data, error, reload, setData } = useAdminData<AdminRequest[]>("requests")
  const notice = useNotice()
  const [status, setStatus] = useState("pending")
  const [query, setQuery] = useState("")

  const shown = useMemo(() => {
    const text = query.trim().toLowerCase()
    return (data ?? []).filter(item => (status === "all" || item.status === status) &&
      (!text || [item.id, item.name, item.email, item.company, item.phone, item.subject].some(value => value?.toLowerCase().includes(text))))
  }, [data, status, query])

  async function update(id: string, next: string) {
    try {
      const saved = await adminFetch<AdminRequest>("requests/" + id, { method: "PUT", body: { status: next } })
      setData(list => list.map(item => (item.id === id ? saved : item)))
      notice(`${id} : ${label(REQUEST_STATUS, next).name.toLowerCase()}.`)
    } catch (problem) { notice(messageOf(problem), true) }
  }
  async function remove(item: AdminRequest) {
    if (!window.confirm(`Supprimer définitivement la demande ${item.id} de ${item.name} ?`)) return
    try {
      await adminFetch("requests/" + item.id, { method: "DELETE" })
      setData(list => list.filter(other => other.id !== item.id))
      notice("Demande supprimée.")
    } catch (problem) { notice(messageOf(problem), true) }
  }

  return (
    <>
      <PageTitle title="Demandes" intro="Contact, location Rento et devis. Chaque demande est enregistrée ici, même si l’e-mail de notification n’est pas parti." />
      {!data ? <Loading error={error} retry={reload} /> : (
        <>
          <div className="mb-5 flex flex-wrap gap-2.5">
            <div role="group" aria-label="Filtrer par état" className="flex flex-wrap gap-2">
              {[["pending", "À traiter"], ["contacted", "Contacté"], ["quoted", "Devis envoyé"], ["accepted", "Gagnées"], ["rejected", "Sans suite"], ["all", "Toutes"]].map(([value, name]) => {
                const count = value === "all" ? data.length : data.filter(item => item.status === value).length
                return <button key={value} type="button" aria-pressed={status === value} onClick={() => setStatus(value)} className={"bouton bouton-contour aria-pressed:border-navy aria-pressed:bg-navy aria-pressed:text-white " + slim}>{name} <span className="font-sans font-normal opacity-80">{count}</span></button>
              })}
            </div>
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Nom, entreprise, référence…" aria-label="Rechercher une demande" className="champ h-10 max-w-sm flex-1 text-sm" />
          </div>
          {shown.length === 0 && <p className="panneau text-steel">Aucune demande dans cette vue.</p>}
          <ul className="space-y-4">
            {shown.map(item => {
              const state = label(REQUEST_STATUS, item.status)
              return (
                <li key={item.id} className="panneau">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl">{item.subject}</h2>
                      <p className="mt-0.5 text-[13px] text-steel">{item.id} · {formatDate(item.createdAt, true)}</p>
                    </div>
                    <Badge tone={state.tone}>{state.name}</Badge>
                  </div>
                  <p className="mt-3"><b className="font-display">{item.name}</b>{item.company && <> · {item.company}</>}</p>
                  <p className="flex flex-wrap gap-x-4"><a className="lien font-sans font-normal" href={`mailto:${item.email}?subject=${encodeURIComponent("Votre demande Ekwip " + item.id)}`}>{item.email}</a>{item.phone && <a className="lien font-sans font-normal" href={"tel:" + item.phone.replace(/[^\d+]/g, "")}>{item.phone}</a>}</p>
                  {item.message && <p className="mt-3 max-w-[85ch] whitespace-pre-wrap [overflow-wrap:anywhere]">{item.message}</p>}
                  <OriginNote origin={item.origin} />
                  {item.items.length > 0 && (
                    <ul className="mt-3 divide-y divide-line border-y border-line">
                      {item.items.map((line, index) => <li key={index} className="flex justify-between gap-4 py-2"><span>{line.quantity} × {line.productName}{line.sku && <span className="text-steel"> · {line.sku}</span>}</span>{line.unitPrice !== null && <span className="shrink-0 tabular-nums">{formatPrice(line.unitPrice * line.quantity)} HT</span>}</li>)}
                    </ul>
                  )}
                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <label className="flex items-center gap-2">État
                      <select value={item.status} onChange={event => update(item.id, event.target.value)} className="champ h-10 w-auto py-1.5 text-sm">
                        {Object.entries(REQUEST_STATUS).map(([value, { name }]) => <option key={value} value={value}>{name}</option>)}
                      </select>
                    </label>
                    <button type="button" onClick={() => remove(item)} className="ml-auto min-h-[40px] text-sm text-red-800 underline underline-offset-4">Supprimer</button>
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </>
  )
}
