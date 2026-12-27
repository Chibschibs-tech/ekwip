"use client"

import { useState, type FormEvent } from "react"
import { adminFetch, messageOf, useAdminData } from "@/components/admin/api"
import { useNotice } from "@/components/admin/notice"
import { Modal, SelectField } from "@/components/admin/ui"
import { Field, formText } from "@/components/shop/fields"
import { ROUNDINGS, type Rounding } from "@/lib/admin/suppliers/model"
import { sellingPrice } from "@/lib/admin/suppliers/pricing"
import type { SupplierOverview } from "@/lib/admin/suppliers/store"
import type { listCategories } from "@/lib/admin/taxonomy"
import { formatPrice } from "@/lib/commerce"

const read = (text: string) => Number(text.replace(",", "."))

export function SettingsModal({ rule, onClose, onSaved }: { rule: SupplierOverview["rule"]; onClose: () => void; onSaved: () => void }) {
  const notice = useNotice()
  const categories = useAdminData<Awaited<ReturnType<typeof listCategories>>>("categories")
  const [coefficient, setCoefficient] = useState(rule.coefficient ? String(rule.coefficient) : "")
  const [rounding, setRounding] = useState<Rounding>(rule.rounding)
  const [saving, setSaving] = useState(false)
  const value = read(coefficient)
  const shown = categories.data?.filter(category => category.productCount > 0 || rule.categories[category.id])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const exceptions = Object.fromEntries((shown ?? []).flatMap(({ id }) => { const text = formText(data, "category:" + id); return text ? [[id, read(text)]] : [] }))
    setSaving(true)
    try {
      await adminFetch("suppliers/settings", { method: "PUT", body: { coefficient: value, categories: exceptions, rounding, threshold: formText(data, "threshold") } })
      notice("Réglages enregistrés. Ils serviront à la prochaine mise à jour.")
      onSaved()
    } catch (problem) { notice(messageOf(problem), true); setSaving(false) }
  }
  return (
    <Modal title="Réglages des prix" onClose={onClose}>
      <form onSubmit={submit} className="space-y-5">
        <Field label="Coefficient de vente" value={coefficient} onChange={event => setCoefficient(event.target.value)} inputMode="decimal" pattern="\d{1,2}([.,]\d{1,4})?" title="Un nombre comme 1,3"
          hint={value >= 1 && value <= 10 ? `Prix de vente HT = prix d’achat HT × ${value.toLocaleString("fr-FR", { maximumFractionDigits: 4 })}. Un achat à 1 000 DH donne ${formatPrice(sellingPrice(1000, null, { coefficient: value, categories: {}, rounding, threshold: 20 }))}.` : "Entre 1 et 10."} />
        <SelectField label="Arrondi du prix de vente" value={rounding} onChange={event => setRounding(event.target.value as Rounding)}>
          {Object.entries(ROUNDINGS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </SelectField>
        <Field label="Seuil d’alerte, en %" name="threshold" type="number" min={1} max={100} step={1} inputMode="numeric" defaultValue={rule.threshold} hint="Une variation égale ou supérieure n’est jamais appliquée sans votre accord." />
        <details open={Object.keys(rule.categories).length > 0}>
          <summary className="lien flex min-h-[44px] cursor-pointer items-center">Coefficient différent pour une catégorie</summary>
          <p className="mb-3 mt-1 text-[13px] text-steel">Laissez vide pour garder le coefficient général.</p>
          {!shown ? <p className="text-steel">{categories.error || "Chargement…"}</p> : (
            <ul className="divide-y divide-line border-y border-line">
              {shown.map(category => (
                <li key={category.id}><label className="flex min-h-[56px] items-center justify-between gap-4"><span>{category.name}</span>
                  <input name={"category:" + category.id} inputMode="decimal" pattern="\d{1,2}([.,]\d{1,4})?" title="Un nombre comme 1,3" defaultValue={rule.categories[category.id] ?? ""} placeholder={coefficient} className="champ h-11 w-24 text-right" /></label></li>
              ))}
            </ul>
          )}
        </details>
        <p className="text-[13px] text-steel">Les prix en boutique ne changent pas tout de suite : la nouvelle règle est proposée à la prochaine comparaison.</p>
        <button type="submit" disabled={saving || !shown} className="bouton bouton-plein w-full">{saving ? "Enregistrement…" : "Enregistrer"}</button>
      </form>
    </Modal>
  )
}
