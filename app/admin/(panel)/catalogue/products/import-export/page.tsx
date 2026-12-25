"use client"

import { useState, type FormEvent } from "react"
import { adminFetch, messageOf, useAdminData } from "@/components/admin/api"
import { PRODUCT_STATUS } from "@/components/admin/labels"
import { useNotice } from "@/components/admin/notice"
import { readSheet, writeSheet } from "@/components/admin/sheet"
import { Check, PageTitle, SelectField, TableBox } from "@/components/admin/ui"
import { formText } from "@/components/shop/fields"
import type { SheetRow } from "@/lib/admin/products"
import type { listCategories } from "@/lib/admin/taxonomy"

type Result = { created: number; updated: number; errors: { row: number; sku: string; error: string }[] }
const BATCH = 100
const TEMPLATE = [{ "SKU": "EXEMPLE-001", "Nom": "Nom du produit", "Description": "Désignation, caractéristique, caractéristique", "Catégorie": "Ordinateurs portables", "Marque": "Dell", "Type": "sale", "Prix HT": 1000, "Prix barré HT": "", "Prix d'achat HT": 800, "Stock": 0, "Seuil stock bas": 5, "Statut": "draft", "Images": "https://…" }]

export default function ImportExportPage() {
  const notice = useNotice()
  const categories = useAdminData<Awaited<ReturnType<typeof listCategories>>>("categories")
  const [file, setFile] = useState<{ name: string; rows: SheetRow[] } | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [result, setResult] = useState<Result | null>(null)

  async function choose(selected: File | undefined) {
    setResult(null)
    setFile(null)
    if (!selected) return
    try {
      const rows = await readSheet(selected)
      if (!rows.length) throw new Error("Ce fichier ne contient aucune ligne.")
      setFile({ name: selected.name, rows })
    } catch (problem) { notice(problem instanceof Error ? problem.message : "Fichier illisible.", true) }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!file) return
    const data = new FormData(event.currentTarget)
    const options = { productType: formText(data, "productType"), status: formText(data, "status"), createBrands: data.get("createBrands") === "on" }
    const total: Result = { created: 0, updated: 0, errors: [] }
    setResult(null)
    try {
      for (let start = 0; start < file.rows.length; start += BATCH) {
        setProgress(start / file.rows.length)
        const part = await adminFetch<Result>("products/import", { method: "POST", body: { rows: file.rows.slice(start, start + BATCH), firstRow: start + 2, options } })
        total.created += part.created
        total.updated += part.updated
        total.errors.push(...part.errors)
      }
      notice("Import terminé.")
    } catch (problem) { notice(messageOf(problem) + " Les lignes déjà traitées restent enregistrées ; relancer le fichier est sans risque.", true) }
    setProgress(null)
    setResult(total)
  }

  async function exportAll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = new URLSearchParams([...new FormData(event.currentTarget)].filter(([, value]) => value) as [string, string][])
    try {
      const rows = await adminFetch<Record<string, string | number>[]>("products/export?" + query)
      if (!rows.length) return notice("Aucun produit à exporter.", true)
      await writeSheet(rows, `ekwip-produits-${new Date().toISOString().slice(0, 10)}.xlsx`)
    } catch (problem) { notice(messageOf(problem), true) }
  }

  return (
    <>
      <PageTitle title="Import et export" />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.5fr_1fr]">
        <form onSubmit={submit} className="panneau space-y-5">
          <div>
            <h2 className="text-xl">Importer un fichier</h2>
            <p className="mt-1.5 text-steel">Un produit est reconnu par sa référence (SKU). S’il existe, seules les colonnes remplies du fichier sont modifiées. Les prix sont HT.</p>
            <button type="button" onClick={() => writeSheet(TEMPLATE, "modele-import-ekwip.xlsx")} className="lien mt-2">Télécharger le modèle</button>
          </div>
          <label className="etiquette">Fichier .xlsx ou .csv<input type="file" accept=".xlsx,.csv" onChange={event => void choose(event.target.files?.[0])} className="champ mt-1.5 font-sans font-normal" /></label>
          {file && (
            <div>
              <p className="mb-2"><b className="font-display">{file.rows.length} ligne{file.rows.length > 1 ? "s" : ""}</b> dans {file.name}. Aperçu :</p>
              <TableBox><thead><tr>{Object.keys(file.rows[0]).slice(0, 7).map(name => <th key={name}>{name}</th>)}</tr></thead>
                <tbody>{file.rows.slice(0, 4).map((row, index) => <tr key={index}>{Object.keys(file.rows[0]).slice(0, 7).map(name => <td key={name} className="max-w-[200px] truncate">{String(row[name] ?? "")}</td>)}</tr>)}</tbody></TableBox>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField label="Type des nouveaux produits" name="productType" defaultValue="sale"><option value="sale">Vente</option><option value="rent">Location</option></SelectField>
            <SelectField label="État des nouveaux produits" name="status" defaultValue="draft">{Object.entries(PRODUCT_STATUS).map(([value, { name }]) => <option key={value} value={value}>{name}</option>)}</SelectField>
          </div>
          <Check label="Créer les marques inconnues" name="createBrands" defaultChecked />
          <button type="submit" disabled={!file || progress !== null} className="bouton bouton-plein">{progress === null ? "Importer" : `Import en cours : ${Math.round(progress * 100)} %`}</button>
          {result && (
            <div role="status" className="rounded-xl bg-mist p-4">
              <p><b className="font-display">{result.created}</b> créé{result.created > 1 ? "s" : ""}, <b className="font-display">{result.updated}</b> mis à jour, <b className="font-display">{result.errors.length}</b> refusé{result.errors.length > 1 ? "s" : ""}.</p>
              {result.errors.length > 0 && <ul className="mt-3 max-h-64 overflow-y-auto">{result.errors.map(item => <li key={item.row}>Ligne {item.row} ({item.sku}) : {item.error}</li>)}</ul>}
            </div>
          )}
        </form>
        <form onSubmit={exportAll} className="panneau space-y-4 self-start">
          <h2 className="text-xl">Exporter</h2>
          <p className="text-steel">Le fichier contient les prix d’achat. Il peut être modifié puis réimporté.</p>
          <SelectField label="Catégorie" name="categoryId"><option value="">Toutes</option>{categories.data?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectField>
          <SelectField label="Type" name="productType"><option value="">Tous</option><option value="sale">Vente</option><option value="rent">Location</option></SelectField>
          <SelectField label="État" name="status"><option value="">Tous</option>{Object.entries(PRODUCT_STATUS).map(([value, { name }]) => <option key={value} value={value}>{name}</option>)}</SelectField>
          <button type="submit" className="bouton bouton-contour w-full">Exporter en Excel</button>
        </form>
      </div>
    </>
  )
}
