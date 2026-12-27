"use client"

import type { FormEvent } from "react"
import { Modal, SelectField, TableBox } from "@/components/admin/ui"
import type { Columns, ParsedSheet, Role } from "@/lib/admin/suppliers/parse"
import { useNotice } from "@/components/admin/notice"

const ROLES: [Role, string][] = [
  ["reference", "Référence constructeur"], ["designation", "Désignation"], ["price", "Prix d’achat HT"],
  ["listPrice", "Prix public HT (facultatif)"], ["availability", "Disponibilité (facultatif)"], ["brand", "Marque (facultatif)"], ["family", "Famille (facultatif)"],
]
const NEEDED: Role[] = ["reference", "designation", "price"]
const letter = (index: number) => (index >= 26 ? String.fromCharCode(64 + Math.floor(index / 26)) : "") + String.fromCharCode(65 + (index % 26))

/** Indique au site quelle colonne contient quoi, quand les intitulés ne suffisent pas. */
export function ColumnsModal({ sheet, same, onSave, onClose }: { sheet: ParsedSheet; same: number; onSave: (columns: Columns) => void; onClose: () => void }) {
  const notice = useNotice()
  const width = Math.max(sheet.header.length, ...sheet.sample.map(row => row.length))
  const names = Array.from({ length: width }, (_, index) => letter(index) + (sheet.header[index] ? " · " + sheet.header[index] : ""))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const columns = Object.fromEntries(ROLES.flatMap(([role]) => (data.get(role) ? [[role, Number(data.get(role))]] : []))) as Columns
    if (new Set(Object.values(columns)).size !== Object.keys(columns).length) return notice("Une même colonne est choisie deux fois.", true)
    onSave(columns)
  }
  return (
    <Modal title={"Colonnes de «\u00a0" + sheet.name + "\u00a0»"} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-5">
        <p className="text-steel">Voici les premières lignes du fichier. Indiquez où se trouvent la référence, la désignation et <b className="text-ink">votre prix d’achat HT</b>, remise comprise.</p>
        <TableBox>
          <thead><tr>{names.map((name, index) => <th key={index}>{name}</th>)}</tr></thead>
          <tbody>{sheet.sample.map((row, line) => <tr key={line}>{names.map((_, index) => <td key={index} className="max-w-[260px] truncate text-sm">{row[index] || "—"}</td>)}</tr>)}</tbody>
        </TableBox>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ROLES.map(([role, label]) => (
            <SelectField key={role} label={label} name={role} required={NEEDED.includes(role)} defaultValue={sheet.columns[role] ?? ""}>
              <option value="">{NEEDED.includes(role) ? "Choisir" : "Aucune"}</option>{names.map((name, index) => <option key={index} value={index}>{name}</option>)}
            </SelectField>
          ))}
        </div>
        <p className="text-[13px] text-steel">{same > 1 && `Ce choix s’applique aux ${same} feuilles qui ont les mêmes colonnes. `}Il sera repris automatiquement pour les prochains fichiers du même format.</p>
        <div className="flex flex-wrap gap-2.5">
          <button type="submit" className="bouton bouton-plein">Utiliser ces colonnes</button>
          <button type="button" onClick={() => onSave({})} className="bouton bouton-contour">{same > 1 ? "Ignorer ces feuilles" : "Ignorer cette feuille"}</button>
        </div>
      </form>
    </Modal>
  )
}
