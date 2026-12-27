"use client"

import { ChevronRight, FileSpreadsheet, Upload } from "lucide-react"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import { adminFetch, messageOf } from "@/components/admin/api"
import { useNotice } from "@/components/admin/notice"
import { Badge, SelectField } from "@/components/admin/ui"
import { Field } from "@/components/shop/fields"
import { seriesOf, SUPPLIERS, type SupplierId } from "@/lib/admin/suppliers/model"
import { analyzeBook, guessDate, guessSeries, guessSupplier, type ColumnMaps, type Columns, type ParsedSheet } from "@/lib/admin/suppliers/parse"
import type { SupplierOverview, SupplierList } from "@/lib/admin/suppliers/store"
import { readWorkbook, type Sheet } from "@/lib/admin/suppliers/workbook"
import { ColumnsModal } from "./columns"
import { fingerprint, sendList } from "./send"
import { compact, formatDay, listName, plural } from "./text"

type Loaded = { id: string; name: string; hash: string; sheets: Sheet[]; supplier: SupplierId | ""; series: string; date: string }
type Card = Loaded & { parsed: ParsedSheet[] }

export function UploadPanel({ data }: { data: SupplierOverview }) {
  const router = useRouter()
  const notice = useNotice()
  const [files, setFiles] = useState<Loaded[]>([])
  const [maps, setMaps] = useState<ColumnMaps>(data.columnMaps)
  const [reading, setReading] = useState(false)
  const [progress, setProgress] = useState("")
  const [editing, setEditing] = useState<ParsedSheet | null>(null)
  const cards = useMemo<Card[]>(() => files.map(file => ({ ...file, parsed: analyzeBook(file.sheets, maps) })), [files, maps])
  const current = data.history.find(run => run.id === data.latest)?.lists ?? []
  const ready = cards.length > 0 && cards.every(card => card.supplier && card.date && card.parsed.some(sheet => sheet.offers.length) && !card.parsed.some(sheet => sheet.status === "unsure"))

  async function choose(selected: FileList | null) {
    if (!selected?.length) return
    setReading(true)
    for (const file of [...selected].slice(0, 12)) {
      try {
        const content = await file.arrayBuffer(), hash = await fingerprint(content)
        const sheets = await readWorkbook(file.name, content), parsed = analyzeBook(sheets, maps)
        const supplier = guessSupplier(file.name, parsed)
        const titles = sheets.slice(0, 5).flatMap(sheet => sheet.rows.slice(0, 3).flat()).filter((cell): cell is string => typeof cell === "string")
        const loaded: Loaded = { id: hash, name: file.name, hash, sheets, supplier: supplier ?? "", series: guessSeries(file.name, supplier, parsed), date: guessDate([file.name, ...titles], new Date(file.lastModified)) }
        setFiles(list => [...list.filter(item => item.id !== hash), loaded])
      } catch (problem) { notice(`${file.name} : ${messageOf(problem)}`, true) }
    }
    setReading(false)
  }
  const change = (id: string, value: Partial<Loaded>) => setFiles(list => list.map(item => (item.id === id ? { ...item, ...value } : item)))

  async function saveColumns(columns: Columns) {
    if (!editing) return
    setMaps(previous => ({ ...previous, [editing.signature]: columns }))
    setEditing(null)
    await adminFetch("suppliers/columns", { method: "PUT", body: { signature: editing.signature, columns } }).catch(problem => notice("Choix gardé pour cette fois seulement. " + messageOf(problem), true))
  }

  async function compareAll() {
    if (data.draft && !window.confirm("Une mise à jour est déjà en préparation. La remplacer ? Rien n’a encore été appliqué.")) return
    try {
      const lists: string[] = []
      for (const card of cards) {
        const offers = card.parsed.flatMap(sheet => sheet.offers)
        lists.push(await sendList({
          supplier: card.supplier as SupplierId, series: card.series, fileName: card.name.slice(0, 255), fileHash: card.hash, date: card.date, offers,
          stats: { sheets: card.parsed.filter(sheet => sheet.status === "read").length, ignored: card.parsed.filter(sheet => sheet.status === "ignored").length },
        }, sent => setProgress(`${card.supplier ? SUPPLIERS[card.supplier].name : ""} : ${sent.toLocaleString("fr-FR")} lignes sur ${offers.length.toLocaleString("fr-FR")}`)))
      }
      setProgress("Comparaison en cours…")
      const { id } = await adminFetch<{ id: string }>("suppliers/runs", { method: "POST", body: { lists } })
      router.push("/admin/catalogue/fournisseurs/" + id)
    } catch (problem) { notice(messageOf(problem) + " La boutique n’a pas été modifiée.", true); setProgress("") }
  }

  return (
    <section className="panneau" aria-labelledby="ajout">
      <h2 id="ajout" className="text-xl">Ajouter les listes de prix</h2>
      <p className="mt-1.5 text-steel">Un ou plusieurs fichiers .xlsx ou .csv, tels que le fournisseur vous les envoie. Les fichiers restent sur votre appareil : seules les références, désignations, prix et disponibilités sont enregistrés.</p>
      <label onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); void choose(event.dataTransfer.files) }}
        className="mt-4 flex min-h-[104px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#b1c3d4] bg-mist px-4 py-5 text-center hover:border-blue has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-[#528cc6]">
        <span className="flex items-center gap-2.5 font-display font-bold text-navy"><Upload className="h-5 w-5" aria-hidden="true" />{reading ? "Lecture du fichier…" : cards.length ? "Ajouter un autre fichier" : "Choisir les fichiers"}</span>
        <span className="hidden text-[13px] text-steel sm:block">ou déposez-les ici : .xlsx, .csv</span>
        <input type="file" multiple accept=".xlsx,.csv" disabled={reading || progress !== ""} className="sr-only" onChange={event => { void choose(event.target.files); event.target.value = "" }} />
      </label>

      {cards.length > 0 && (
        <ul className="mt-5 space-y-4">
          {cards.map(card => <FileCard key={card.id} card={card} current={current} twin={cards.some(other => other.id !== card.id && other.supplier === card.supplier && other.series === card.series)}
            onChange={value => change(card.id, value)} onRemove={() => setFiles(list => list.filter(item => item.id !== card.id))} onColumns={setEditing} />)}
        </ul>
      )}
      {cards.length > 0 && (
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2" aria-live="polite">
          <button type="button" disabled={!ready || progress !== "" || reading} onClick={compareAll} className="bouton bouton-plein w-full sm:w-auto">{progress ? "Envoi en cours…" : "Comparer avec la boutique"}</button>
          <p className="text-steel">{progress || (ready ? "Aucun prix ne change à cette étape." : "Complétez les points signalés ci-dessus.")}</p>
        </div>
      )}
      {editing && <ColumnsModal sheet={editing} same={cards.flatMap(card => card.parsed).filter(sheet => sheet.signature === editing.signature).length} onSave={saveColumns} onClose={() => setEditing(null)} />}
    </section>
  )
}

function FileCard({ card, current, twin, onChange, onRemove, onColumns }: {
  card: Card; current: SupplierList[]; twin: boolean; onChange: (value: Partial<Loaded>) => void; onRemove: () => void; onColumns: (sheet: ParsedSheet) => void
}) {
  const offers = card.parsed.flatMap(sheet => sheet.offers), read = card.parsed.filter(sheet => sheet.status === "read"), ignored = card.parsed.filter(sheet => sheet.status === "ignored")
  const unsure = [...new Map(card.parsed.filter(sheet => sheet.status === "unsure").map(sheet => [sheet.signature, sheet])).values()]
  const unread = offers.filter(offer => offer.issue).length, withoutPrice = offers.filter(offer => offer.price === null && !offer.issue).length
  const previous = current.find(list => list.supplier === card.supplier && list.series === card.series)
  const formats = [...new Map(read.map(sheet => [sheet.signature, sheet])).values()]

  return (
    <li className="rounded-xl border border-line p-4">
      <div className="flex items-start gap-3">
        <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-blue" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="break-words font-display font-bold">{card.name}</p>
          <p className="text-steel">{[plural(offers.length - unread, "produit lu", "produits lus"), withoutPrice && withoutPrice + " sans prix communiqué", unread && plural(unread, "ligne illisible", "lignes illisibles")].filter(Boolean).join(", ")}</p>
        </div>
        <button type="button" onClick={onRemove} aria-label={"Retirer " + card.name} className="-mr-1 -mt-1 min-h-[44px] shrink-0 px-1 text-sm text-red-800 underline underline-offset-4">Retirer</button>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <SelectField label="Fournisseur" value={card.supplier} onChange={event => onChange({ supplier: event.target.value as SupplierId, series: guessSeries(card.name, event.target.value as SupplierId, card.parsed) })}>
          {!card.supplier && <option value="">Choisir</option>}{Object.entries(SUPPLIERS).map(([id, { name }]) => <option key={id} value={id}>{name}</option>)}
        </SelectField>
        <SelectField label="Contenu" value={card.supplier && card.series} disabled={!card.supplier} onChange={event => onChange({ series: event.target.value })}>{!card.supplier && <option value="">—</option>}{Object.entries(seriesOf(card.supplier)).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</SelectField>
        <Field label="Date de la liste" type="date" value={card.date} max={new Date().toISOString().slice(0, 10)} min="2020-01-01" onChange={event => onChange({ date: event.target.value })} />
      </div>
      <div className="mt-3 space-y-2">
        {unsure.map(sheet => (
          <div key={sheet.signature} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#fdf1d8] px-3.5 py-2 text-[#6b4400]">
            <p className="min-w-0"><b className="font-display">« {sheet.name} »</b> : {sheet.problem}.</p>
            <button type="button" onClick={() => onColumns(sheet)} className={"bouton bouton-contour " + compact}>Choisir les colonnes</button>
          </div>
        ))}
        {!card.supplier && <Hint>Indiquez le fournisseur de ce fichier.</Hint>}
        {unsure.length === 0 && offers.length === 0 && <Hint>Aucun produit trouvé dans ce fichier.</Hint>}
        {previous && previous.date > card.date && <Hint>Une liste plus récente, du {formatDay(previous.date)}, est déjà utilisée pour « {listName(previous)} ».</Hint>}
        {twin && <Hint>Deux fichiers portent le même contenu : les deux seront utilisés. Si une référence y figure deux fois, la liste la plus récente l’emporte.</Hint>}
        {formats.map(sheet => (
          <div key={sheet.signature} className="flex flex-wrap items-center justify-between gap-x-4 rounded-lg bg-mist px-3.5 py-1">
            <p>Prix d’achat lu dans la colonne <b>« {sheet.header[sheet.columns.price!] || "n° " + (sheet.columns.price! + 1)} »</b>{formats.length > 1 && `, feuille ${sheet.name}`}</p>
            <button type="button" onClick={() => onColumns(sheet)} className="lien min-h-[44px] text-sm">Modifier les colonnes</button>
          </div>
        ))}
        {read.length > 0 && (
          <details className="group -mb-2">
            <summary className="flex min-h-[44px] cursor-pointer list-none items-center gap-1.5 text-steel underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden"><ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" aria-hidden="true" />{plural(read.length, "feuille lue", "feuilles lues")}{ignored.length > 0 && `, ${plural(ignored.length, "ignorée")}`}</summary>
            <div className="space-y-3 pb-3 text-sm">
              <ul className="flex flex-wrap gap-1.5">{read.map(sheet => <li key={sheet.name}><Badge>{sheet.name} : {sheet.offers.length}</Badge></li>)}</ul>
              {ignored.length > 0 && <div><p className="text-steel">Ignorées, sans tableau de prix :</p><ul className="mt-1 flex flex-wrap gap-1.5">{ignored.map(sheet => (
                <li key={sheet.name}>{sheet.sample.length > 0 ? <button type="button" onClick={() => onColumns(sheet)} className="lien min-h-[44px]">{sheet.name}</button> : <Badge>{sheet.name}</Badge>}</li>))}</ul></div>}
            </div>
          </details>
        )}
      </div>
    </li>
  )
}

const Hint = ({ children }: { children: React.ReactNode }) => <p className="rounded-lg bg-[#fdf1d8] px-3.5 py-2.5 text-[#6b4400]">{children}</p>
