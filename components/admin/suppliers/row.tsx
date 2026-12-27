"use client"

import { Lock, LockOpen } from "lucide-react"
import type { ReactNode } from "react"
import { Badge, type Tone } from "@/components/admin/ui"
import { ISSUES, REASONS, supplierName, type Issue } from "@/lib/admin/suppliers/model"
import type { DecisionInput } from "@/lib/admin/suppliers/schemas"
import type { RunItem } from "@/lib/admin/suppliers/store"
import { formatPrice } from "@/lib/commerce"
import { compact, formatDay, signed } from "./text"

export type Choice = { id: string; name: string }
type Props = {
  item: RunItem; draft: boolean; busy: boolean; categories: Choice[]; brands: Choice[]
  onSelect: (selected: boolean) => void; onDecide: (decision: DecisionInput) => void; onLock: (locked: boolean) => void
}

const WARNING = new Set(["perte", "doublon-identique", "partage", "jumeau", "a-rapprocher", "nc-prioritaire", "rupture-prioritaire", "rupture"])

/** Une ligne de contrôle : le produit, les prix avant et après, ce que propose chaque fournisseur. */
export function ItemRow({ item, draft, busy, categories, brands, onSelect, onDecide, onLock }: Props) {
  const fresh = item.productId === null || item.kind === "nouveau", pair = item.kind === "rapprochement"
  const costChanged = item.newCost !== item.oldCost, priceChanged = item.newPrice !== item.oldPrice, stockChanged = item.newStock !== item.oldStock
  const checkbox = "peer mt-1 h-6 w-6 shrink-0 accent-[#13385c]"
  const first = item.offers.find(offer => offer.ref === item.offer) ?? item.offers[0]
  return (
    <li className="grid gap-x-5 gap-y-3 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(220px,0.85fr)_minmax(0,1.1fr)]">
      <div className="flex min-w-0 gap-3.5">
        {draft && item.selectable && <label className="-m-2 flex shrink-0 cursor-pointer items-start p-2"><input type="checkbox" checked={item.selected} disabled={busy} onChange={event => onSelect(event.target.checked)} aria-label={(pair ? "Confirmer " : "Appliquer à ") + item.name} className={checkbox} /></label>}
        <div className="min-w-0">
          <p className="line-clamp-3 break-words font-display font-bold">{item.productId && !item.undone ? <a href={"/admin/catalogue/products/edit/" + item.productId} target="_blank" rel="noopener" className="hover:text-blue">{item.name}</a> : item.name}</p>
          <p className="text-[13px] text-steel">{[item.sku, item.productId === null && first?.reference && "Réf. " + first.reference].filter(Boolean).join(" · ")}</p>
          <p className="mt-1.5 flex flex-wrap gap-1.5 empty:hidden">
            {item.undone && (item.undone === "kept" ? <Badge tone="wait">Laissé tel quel : modifié depuis</Badge> : <Badge>{item.kind === "nouveau" ? "Brouillon retiré" : "Rétabli"}</Badge>)}
            {item.reasons.map(reason => <Badge key={reason} tone={tone(reason)}>{REASONS[reason] ?? reason}</Badge>)}
            {item.cheaper !== null && !pair && <Badge tone="info">{supplierName(first?.supplier === "joutech" ? "disway" : "joutech")} moins cher de {formatPrice(item.cheaper)}</Badge>}
          </p>
          {draft && item.kind === "nouveau" && (
            <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              <Pick label="Catégorie" value={item.categoryId} options={categories} disabled={busy} onChange={id => onDecide({ action: "category", key: item.key, id })} />
              <Pick label="Marque" value={item.brandId} options={brands} disabled={busy} onChange={id => onDecide({ action: "brand", key: item.key, id })} />
            </div>
          )}
        </div>
      </div>

      {!pair && (
        <div className="min-w-0 self-start tabular-nums max-lg:empty:hidden">
          {item.newPrice !== null && <Amount label="Vente HT" before={fresh ? null : item.oldPrice} after={item.newPrice} strong change={priceChanged && !fresh ? <Variation before={item.oldPrice} after={item.newPrice} /> : null} />}
          {(item.newCost ?? item.oldCost) !== null && <Amount label="Achat HT" before={!fresh && costChanged ? item.oldCost : null} after={item.newCost ?? item.oldCost!} change={costChanged && !fresh && !priceChanged ? <Variation before={item.oldCost} after={item.newCost} /> : null} />}
          {stockChanged && !fresh && (item.selectable || !draft) && <StockChange back={Boolean(item.newStock)} pending={draft && !item.selected} />}
          {item.kind === "nouveau" && <p className="mt-1 text-[13px] text-steel">{draft ? "Sera créé en brouillon" : "Créé en brouillon"}{item.newStock === 0 && ", indisponible"}</p>}
          {item.productId && draft && item.kind !== "nouveau" && (
            <button type="button" disabled={busy} onClick={() => onLock(!item.locked)} className="mt-1 inline-flex min-h-[44px] items-center gap-2 text-sm text-steel underline-offset-4 hover:text-blue hover:underline">
              {item.locked ? <><LockOpen className="h-4 w-4" aria-hidden="true" />Déverrouiller le prix de vente</> : <><Lock className="h-4 w-4" aria-hidden="true" />Verrouiller le prix actuel</>}
            </button>
          )}
        </div>
      )}

      <div className={"min-w-0 self-start " + (pair ? "lg:col-span-2" : "")}>
        <Offers item={item} draft={draft} busy={busy} onDecide={onDecide} />
        {draft && pair && (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => onDecide({ action: "link", keys: [item.key], same: true })} className={"bouton bouton-plein " + compact}>C’est le même produit</button>
            <button type="button" disabled={busy} onClick={() => onDecide({ action: "link", keys: [item.key], same: false })} className={"bouton bouton-contour " + compact}>Ce n’est pas lui</button>
          </div>
        )}
        {draft && item.reasons.includes("lien") && <button type="button" disabled={busy} onClick={() => onDecide({ action: "link", keys: [item.key], same: false })} className="lien min-h-[44px] text-sm">Défaire le rapprochement</button>}
      </div>
    </li>
  )
}

const tone = (reason: string): Tone => (WARNING.has(reason) ? "wait" : "neutral")

function Amount({ label, before, after, change, strong = false }: { label: string; before: number | null; after: number; change: ReactNode; strong?: boolean }) {
  return (
    <div className="grid grid-cols-[72px_1fr] items-baseline [&+&]:mt-1.5">
      <span className="text-[13px] text-steel">{label}</span>
      <p className="leading-snug"><span className={strong ? "font-bold" : ""}>{formatPrice(after)}</span> {change}
        {before !== null && before !== after && <span className="block text-[13px] text-steel">avant {formatPrice(before)}</span>}</p>
    </div>
  )
}
function StockChange({ back, pending }: { back: boolean; pending: boolean }) {
  const text = back ? "De nouveau commandable" : "Sur devis seulement"
  return <p className="mt-1.5"><Badge tone={pending ? "neutral" : back ? "good" : "bad"}>{pending ? "Si coché : " + text.toLowerCase() : text}</Badge></p>
}
function Variation({ before, after }: { before: number | null; after: number | null }) {
  if (before === null || after === null || before <= 0) return null
  const value = Math.round(((after - before) / before) * 1000) / 10
  return <span className={"ml-1 text-[13px] font-bold " + (value > 0 ? "text-[#8c1d13]" : "text-[#0c5a31]")}>{value === 0 ? (after > before ? "+" : "−") + " de 0,1 %" : signed(value)}</span>
}

/** Prix côte à côte. Un clic remplace le choix automatique (Joutech, puis Disway) pour cette mise à jour. */
function Offers({ item, draft, busy, onDecide }: Pick<Props, "item" | "draft" | "busy" | "onDecide">) {
  const pair = item.kind === "rapprochement"
  const several = draft && !pair && item.kind !== "absent" && item.offers.filter(offer => offer.price !== null).length > 1 && !item.reasons.includes("archive")
  if (!item.offers.length) return <p className="text-steel">Sur aucune liste.</p>
  return (
    <>
      <ul className="space-y-1.5">
        {item.offers.map(offer => {
          const used = offer.ref === item.offer
          const text = (
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline gap-x-2"><b className="font-display">{supplierName(offer.supplier)}</b>
                <span className="tabular-nums">{offer.price !== null ? formatPrice(offer.price) : offer.issue ? ISSUES[offer.issue as Issue] ?? "Illisible" : "Prix non communiqué"}</span>
                {offer.price !== null && offer.listPrice !== null && <span className="text-[13px] text-steel">{offer.listPrice > offer.price ? `au lieu de ${formatPrice(offer.listPrice)}` : "sans remise"}</span>}
                {offer.availability && <span className="text-[13px] text-steel">{offer.availability}</span>}</span>
              {(pair || item.productId === null || item.kind === "doublon" || item.reasons.includes("lien")) && offer.designation && <span className="line-clamp-2 break-words text-[13px]">{offer.designation}</span>}
              <span className="block break-words text-[13px] text-steel">Réf. {offer.reference || "absente"}</span>
              <span className="block break-words text-[13px] text-steel">{offer.sheet}, ligne {offer.row} · {formatDay(offer.date)}</span>
            </span>
          )
          const box = "flex min-h-[44px] items-start gap-3 rounded-lg py-2 " + (used ? "bg-mist px-3" : several ? "px-3" : "")
          return (
            <li key={offer.ref}>{several && offer.price !== null ? (
              <label className={box + " cursor-pointer hover:bg-mist"}><input type="radio" name={"offre-" + item.key} checked={used} disabled={busy} onChange={() => onDecide({ action: "offer", key: item.key, offer: offer.ref })} className="mt-1 h-5 w-5 shrink-0 accent-[#13385c]" />{text}</label>
            ) : <div className={box}>{text}</div>}</li>
          )
        })}
      </ul>
      {draft && item.reasons.includes("choix") && <button type="button" disabled={busy} onClick={() => onDecide({ action: "offer", key: item.key, offer: null })} className="lien min-h-[44px] text-sm">Revenir au choix automatique</button>}
    </>
  )
}

function Pick({ label, value, options, disabled, onChange }: { label: string; value: string | null; options: Choice[]; disabled: boolean; onChange: (id: string | null) => void }) {
  return (
    <select aria-label={label} value={value ?? ""} disabled={disabled} onChange={event => onChange(event.target.value || null)} className="champ h-11 py-1.5 text-sm">
      <option value="">{label} à choisir</option>{options.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
    </select>
  )
}
