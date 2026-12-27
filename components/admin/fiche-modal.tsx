"use client"

import { useState, type FormEvent } from "react"
import { Field, formText } from "@/components/shop/fields"
import type { SheetDetail } from "@/lib/admin/fiches"
import { adminFetch, messageOf, useAdminData } from "./api"
import { ABSENCE } from "./labels"
import { useNotice } from "./notice"
import { Loading, Modal, slim } from "./ui"

/** Vérification d’une fiche : choix des photos et des caractéristiques, écarts, référence corrigée. */
export function SheetModal({ id, ready, onClose, onChange }: { id: string; ready: boolean; onClose: () => void; onChange: () => void }) {
  const { data, error, reload, setData } = useAdminData<SheetDetail>("fiches/" + id)
  return (
    <Modal title={data?.state === "proposed" ? "Vérifier la fiche" : "Fiche du fabricant"} onClose={onClose} wide>
      {!data ? <Loading error={error} retry={reload} />
        : <Detail key={data.photos.map(photo => photo.id).join() + data.state} detail={data} ready={ready} onClose={onClose} onChange={onChange} onDetail={detail => setData(() => detail)} />}
    </Modal>
  )
}

function Detail({ detail, ready, onClose, onChange, onDetail }: { detail: SheetDetail; ready: boolean; onClose: () => void; onChange: () => void; onDetail: (detail: SheetDetail) => void }) {
  const notice = useNotice()
  const [photos, setPhotos] = useState(() => new Set(detail.photos.map(photo => photo.id)))
  const [attributes, setAttributes] = useState(() => new Set(detail.attributes.filter(item => !item.byHand).map(item => item.key)))
  const [working, setWorking] = useState("")
  const proposed = detail.state === "proposed"
  const flip = (set: Set<string>, value: string) => { const next = new Set(set); if (!next.delete(value)) next.add(value); return next }

  async function decide(action: "publish" | "refuse" | "withdraw", message: string) {
    if (action === "withdraw" && !window.confirm("Retirer de la boutique les photos, les caractéristiques et la fiche technique venues du fabricant ? Vos saisies restent en place.")) return
    setWorking(action)
    try {
      await adminFetch("fiches/decision", { method: "POST", body: { action, ids: [detail.id], ...(action === "publish" ? { photos: [...photos], attributes: [...attributes] } : {}) } })
      notice(message)
      onChange()
      onClose()
    } catch (problem) { notice(messageOf(problem), true); setWorking("") }
  }
  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setWorking("search")
    try {
      const { state, detail: next } = await adminFetch<{ state: string; detail: SheetDetail }>("fiches/" + detail.id, { method: "POST", body: { brand: formText(form, "brand"), code: formText(form, "code") } })
      notice(state === "proposed" ? "Fiche trouvée." : `Pas de fiche : ${ABSENCE[next.reason ?? "missing"].name.toLowerCase()}.`, state !== "proposed")
      onDetail(next)
      onChange()
    } catch (problem) { notice(messageOf(problem), true) }
    setWorking("")
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="font-display text-lg font-bold leading-snug">{detail.name}</p>
        <p className="mt-1 text-[13px] text-steel">{[detail.sku, detail.brand, detail.reference && "réf. fabricant " + detail.reference].filter(Boolean).join(" · ")}</p>
        <p className="mt-2 text-sm text-[#39516a] [overflow-wrap:anywhere]">{detail.designation}</p>
        {detail.title && detail.state !== "absent" && <p className="mt-2 text-sm"><span className="text-steel">Fiche Icecat {detail.sourceId} : </span><b className="font-display">{detail.title}</b></p>}
      </div>

      {detail.state === "absent" && detail.reason && <p className="rounded-xl bg-mist p-4"><b className="font-display">{ABSENCE[detail.reason].name}.</b> <span className="first-letter:uppercase">{ABSENCE[detail.reason].hint.charAt(0).toUpperCase() + ABSENCE[detail.reason].hint.slice(1)}</span></p>}

      {detail.conflicts.length > 0 && detail.state !== "absent" && (
        <section className="rounded-xl border border-[#ecc57a] bg-[#fdf6e7] p-4">
          <h3 className="text-base">Écarts avec la désignation du distributeur</h3>
          <ul className="mt-2 space-y-1">{detail.conflicts.map(item => <li key={item.name}><b className="font-display">{item.name}</b> : {item.designation} dans la désignation, {item.source} chez le fabricant</li>)}</ul>
          <p className="mt-2 text-sm">La désignation est conservée et les lignes concernées ne seront pas publiées. Vérifiez que les photos montrent le bon modèle.</p>
        </section>
      )}
      {detail.unread.length > 0 && detail.state === "proposed" && <p className="text-sm text-steel">Non comparé, car illisible dans la désignation ou absent de la fiche : {detail.unread.join(", ")}.</p>}

      {(proposed || detail.state === "published") && (
        <section>
          <h3 className="text-base">Photos</h3>
          {detail.handPhotos > 0 ? <p className="mt-1 text-steel">Ce produit a déjà {detail.handPhotos > 1 ? `${detail.handPhotos} photos ajoutées` : "une photo ajoutée"} à la main. {detail.handPhotos > 1 ? "Elles sont conservées" : "Elle est conservée"}.</p>
            : detail.photos.length === 0 ? <p className="mt-1 text-steel">{detail.missed ? "Les photos existent, mais n’ont pas pu être téléchargées. Relancez la recherche ci-dessous." : "Le fabricant n’a pas publié de photo pour cette référence."}</p> : (
              <ul className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {detail.photos.map((photo, index) => (
                  <li key={photo.id}>
                    <label className={"relative block overflow-hidden rounded-xl border bg-white " + (photos.has(photo.id) ? "border-navy ring-1 ring-navy" : "border-line opacity-60") + (proposed ? " cursor-pointer" : "")}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={proposed ? "/api/admin/fiches/photo/" + photo.id : `/media/fiche/${photo.id}/1`} alt={`Photo ${index + 1}`} width={photo.width} height={photo.height} className="aspect-square w-full object-contain p-2" />
                      {proposed && <input type="checkbox" checked={photos.has(photo.id)} onChange={() => setPhotos(flip(photos, photo.id))} aria-label={`Garder la photo ${index + 1}`} className="absolute left-2.5 top-2.5 h-5 w-5 accent-[#13385c]" />}
                    </label>
                  </li>
                ))}
              </ul>
            )}
        </section>
      )}

      {detail.attributes.length > 0 && detail.state !== "absent" && detail.state !== "refused" && (
        <section>
          <h3 className="text-base">Caractéristiques pour les filtres</h3>
          <ul className="mt-2 grid gap-x-6 sm:grid-cols-2">
            {detail.attributes.map(item => (
              <li key={item.key} className="border-b border-line">
                <label className="flex min-h-[44px] items-center gap-3 py-2">
                  {proposed && <input type="checkbox" checked={attributes.has(item.key)} disabled={item.byHand !== null} onChange={() => setAttributes(flip(attributes, item.key))} className="h-5 w-5 shrink-0 accent-[#13385c]" />}
                  <span className="min-w-0"><span className="text-steel">{item.name} : </span>{item.byHand ?? item.value}{item.byHand && <span className="block text-[13px] text-steel">Saisi à la main, conservé. Fabricant : {item.value}</span>}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}

      {detail.groups.length > 0 && detail.state !== "absent" && detail.state !== "refused" && (
        <details className="rounded-xl border border-line">
          <summary className="cursor-pointer px-4 py-3 font-display font-bold">Fiche technique : {detail.groups.reduce((sum, group) => sum + group.items.length, 0)} lignes</summary>
          <div className="space-y-4 border-t border-line p-4 text-sm">
            {detail.groups.map(group => <div key={group.name}><h4 className="font-display font-bold">{group.name}</h4>
              <dl>{group.items.map(([name, value]) => <div key={name} className="grid grid-cols-[1fr_1.2fr] gap-3 border-b border-line py-1.5"><dt className="text-steel">{name}</dt><dd className="[overflow-wrap:anywhere]">{value}</dd></div>)}</dl></div>)}
          </div>
        </details>
      )}

      <div className="flex flex-wrap gap-2.5">
        {proposed && <button type="button" disabled={working !== ""} onClick={() => decide("publish", "Fiche publiée dans la boutique.")} className="bouton bouton-plein">{working === "publish" ? "Publication…" : "Publier"}</button>}
        {proposed && <button type="button" disabled={working !== ""} onClick={() => decide("refuse", detail.online ? "Nouvelle version écartée. La précédente reste en ligne." : "Fiche écartée.")} className="bouton bouton-contour">Écarter</button>}
        {detail.online && <button type="button" disabled={working !== ""} onClick={() => decide("withdraw", "Fiche retirée de la boutique.")} className="bouton bouton-contour">Retirer de la boutique</button>}
      </div>

      <form onSubmit={search} className="border-t border-line pt-5">
        <h3 className="text-base">Chercher avec une autre référence</h3>
        <p className="mt-1 text-sm text-steel">Utile quand le distributeur a créé sa propre référence. Reprenez celle de l’étiquette ou du site du fabricant ; laissez vide pour revenir à la référence d’origine.</p>
        <div className="mt-3 grid items-end gap-3 sm:grid-cols-[1fr_1.4fr_auto]">
          <Field label="Marque" optional name="brand" defaultValue={detail.search.brand} placeholder={detail.brand ?? undefined} maxLength={100} />
          <Field label="Référence du fabricant" optional name="code" defaultValue={detail.search.code} placeholder={detail.reference ?? undefined} maxLength={100} />
          <button type="submit" disabled={!ready || working !== ""} className={"bouton bouton-contour " + slim.replace("min-h-[40px]", "min-h-[48px]")}>{working === "search" ? "Recherche…" : "Chercher"}</button>
        </div>
      </form>
    </div>
  )
}
