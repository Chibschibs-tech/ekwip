"use client"

import { ArrowLeft, FolderOpen, Trash2, Upload } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import { adminFetch, messageOf, useAdminData } from "@/components/admin/api"
import { shrinkImage } from "@/components/admin/image-field"
import { BrandPhotos } from "@/components/admin/brand-photos"
import { useNotice } from "@/components/admin/notice"
import { writeSheet } from "@/components/admin/sheet"
import { Badge, Loading, PageTitle, SelectField, slim } from "@/components/admin/ui"
import type { listPhotoProducts, Origin, PhotoProduct } from "@/lib/admin/photos"
import { byName, indexCodes, matchPhoto, type Match } from "@/lib/admin/photos/match"

type Data = Awaited<ReturnType<typeof listPhotoProducts>>
type Item = { id: string; file: File; path: string; url: string }
type Group = { key: string; products: PhotoProduct[]; items: Item[]; sure: boolean; existing: number }

const MAX = 4
const IMAGES = /^image\/(png|jpeg|webp|avif)$/
const ORIGIN_NAMES: Record<Origin, string> = {
  marque: "Marque : espace partenaire ou accord écrit", distributeur: "Distributeur : accord écrit reçu", ekwip: "Photos prises par Ekwip",
}
const plural = (count: number, one: string, many = one + "s") => `${count} ${count > 1 ? many : one}`
const optionOf = (item: PhotoProduct) => `${item.reference ?? item.sku} · ${item.name}`

/** Fichiers déposés, dossiers compris : le nom du dossier peut porter la référence. */
async function dropped(transfer: DataTransfer): Promise<{ file: File; path: string }[]> {
  const entries = [...transfer.items].flatMap(item => item.webkitGetAsEntry?.() ?? [])
  if (!entries.length) return [...transfer.files].map(file => ({ file, path: file.name }))
  const found: { file: File; path: string }[] = []
  async function walk(entry: FileSystemEntry) {
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject))
      found.push({ file, path: entry.fullPath.replace(/^\//, "") })
      return
    }
    const reader = (entry as FileSystemDirectoryEntry).createReader()
    // Le navigateur rend un dossier par tranches de cent.
    for (;;) {
      const part = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject))
      if (!part.length) break
      for (const child of part) await walk(child)
    }
  }
  for (const entry of entries) await walk(entry)
  return found
}

export default function PhotosPage() {
  const { data, error, reload } = useAdminData<Data>("photos")
  return (
    <>
      <PageTitle title="Ajouter des photos" intro="Publiez les photos déjà trouvées chez les marques, ou déposez vos propres fichiers : chacun est rangé sous le bon article grâce à la référence écrite dans son nom. Rien n’est publié avant votre accord." />
      <BrandPhotos onDone={reload} />
      {data ? <Board data={data} reload={reload} /> : <Loading error={error} retry={reload} />}
    </>
  )
}

function Board({ data, reload }: { data: Data; reload: () => void }) {
  const notice = useNotice()
  const [items, setItems] = useState<Item[]>([])
  const [placed, setPlaced] = useState<Record<string, string>>({})
  const [chosen, setChosen] = useState<Record<string, boolean>>({})
  const [origin, setOrigin] = useState<Origin | "">("")
  const [progress, setProgress] = useState("")
  const urls = useRef(new Set<string>())
  useEffect(() => { const known = urls.current; return () => known.forEach(url => URL.revokeObjectURL(url)) }, [])

  const index = useMemo(() => indexCodes(data.products), [data])
  const byId = useMemo(() => new Map(data.products.map(item => [item.id, item])), [data])
  const byOption = useMemo(() => new Map(data.products.map(item => [optionOf(item), item.id])), [data])
  const { groups, lost } = useMemo(() => {
    const groups = new Map<string, Group>()
    const lost: Item[] = []
    for (const item of items) {
      const match: Match | null = placed[item.id] ? { ids: [placed[item.id]], code: "", sure: true } : matchPhoto(item.path, index)
      const products = (match?.ids ?? []).flatMap(id => byId.get(id) ?? [])
      if (!match || !products.length) { lost.push(item); continue }
      const key = products.map(product => product.id).join("+")
      const group = groups.get(key) ?? { key, products, items: [], sure: true, existing: Math.max(...products.map(product => product.photos)) }
      group.items.push(item)
      group.sure &&= match.sure
      groups.set(key, group)
    }
    // Ce qui demande une décision vient en premier.
    return { lost, groups: [...groups.values()].sort((a, b) => Number(a.sure) - Number(b.sure) || Number(b.existing > 0) - Number(a.existing > 0) || byName(a.products[0].name, b.products[0].name)) }
  }, [items, placed, index, byId])
  // Une correspondance partielle ou un remplacement n’est jamais coché d’avance.
  const isOn = (group: Group) => chosen[group.key] ?? (group.sure && !group.existing)
  const ready = groups.filter(isOn)

  function add(files: { file: File; path: string }[]) {
    const known = new Set(items.map(item => item.id))
    const added = files.filter(({ file }) => IMAGES.test(file.type)).map(({ file, path }) => ({ file, path, id: `${path}|${file.size}|${file.lastModified}` })).filter(item => !known.has(item.id))
      .map(item => { const url = URL.createObjectURL(item.file); urls.current.add(url); return { ...item, url } })
    const ignored = files.filter(({ file }) => !IMAGES.test(file.type)).length
    if (ignored) notice(`${plural(ignored, "fichier ignoré", "fichiers ignorés")} : formats acceptés JPG, PNG et WebP.`, !added.length)
    setItems([...items, ...added].sort((a, b) => byName(a.path, b.path)))
  }
  function remove(ids: Set<string>) {
    for (const item of items) if (ids.has(item.id)) { URL.revokeObjectURL(item.url); urls.current.delete(item.url) }
    setItems(list => list.filter(item => !ids.has(item.id)))
  }
  function forward(group: Group, position: number) {
    const [before, moved] = [group.items[position - 1], group.items[position]]
    setItems(list => list.map(item => (item.id === before.id ? moved : item.id === moved.id ? before : item)))
  }

  async function publish() {
    if (!origin) return notice("Indiquez d’abord d’où viennent ces photos.", true)
    const replaced = ready.filter(group => group.existing).length
    if (!window.confirm(`Publier les photos de ${plural(ready.length, "article")} dans la boutique ?${replaced ? ` Les photos actuelles de ${plural(replaced, "article")} seront remplacées.` : ""}`)) return
    const sent = new Set<string>(), problems: string[] = []
    let done = 0
    for (const [position, group] of ready.entries()) {
      setProgress(`${position + 1} sur ${ready.length}`)
      const name = group.products[0].name
      try {
        const photos = []
        for (const item of group.items.slice(0, MAX)) photos.push({ name: item.path.slice(-255), data: await shrinkImage(item.file, 1200) })
        const result = await adminFetch<{ done: number; skipped: number; refused: string[] }>("photos", { method: "POST", body: { ids: group.products.map(product => product.id), replace: group.existing > 0, origin, photos } })
        done += result.done
        if (result.refused.length) problems.push(`${name} : ${plural(result.refused.length, "photo trop petite ou illisible", "photos trop petites ou illisibles")}`)
        if (result.skipped) problems.push(`${name} : des photos ont été ajoutées entre-temps, rien n’a été remplacé`)
        group.items.forEach(item => sent.add(item.id))
      } catch (problem) { problems.push(`${name} : ${messageOf(problem)}`) }
    }
    remove(sent)
    setProgress("")
    notice([`${plural(done, "article")} avec ${done > 1 ? "leurs" : "ses"} nouvelles photos.`, ...problems.slice(0, 3), problems.length > 3 ? `Et ${problems.length - 3} autres.` : ""].filter(Boolean).join(" "), problems.length > 0)
    reload()
  }

  const busy = progress !== ""
  return (
    <>
      <section className="panneau" aria-labelledby="choix">
        <h2 id="choix" className="text-xl">Choisir les photos</h2>
        <SelectField label="D’où viennent ces photos ?" value={origin} onChange={event => setOrigin(event.target.value as Origin)} disabled={busy} className="mt-4 max-w-xl">
          <option value="" disabled>Choisir la provenance</option>
          {(Object.entries(ORIGIN_NAMES) as [Origin, string][]).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </SelectField>
        <p className="mt-2 max-w-[80ch] text-[13px] text-steel">Une photo trouvée sur un site public n’est pas libre de droits. La provenance est gardée avec chaque photo.</p>
        <div onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); if (!busy) void dropped(event.dataTransfer).then(add).catch(problem => notice(messageOf(problem), true)) }}
          className="mt-5 flex min-h-[120px] flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed border-[#b1c3d4] bg-mist px-4 py-6 text-center">
          <div className="flex flex-wrap justify-center gap-2.5">
            <Picker icon={Upload} label="Choisir des photos" disabled={busy} onFiles={add} />
            <Picker icon={FolderOpen} label="Choisir un dossier" folder disabled={busy} onFiles={add} />
          </div>
          <p className="text-[13px] text-steel"><span className="hidden lg:inline">Ou déposez-les ici. </span>Exemples lus : <span className="font-mono">A1B23EA_1.jpg</span>, ou un dossier <span className="font-mono">A1B23EA</span>.</p>
        </div>
      </section>

      {items.length > 0 && (
        <div className="sticky top-[62px] z-10 -mx-4 mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-line bg-white px-4 py-3 sm:mx-0 sm:rounded-2xl sm:border lg:top-3" aria-live="polite">
          <button type="button" onClick={publish} disabled={busy || !ready.length} className="bouton bouton-plein w-full sm:w-auto">{busy ? `Envoi, ${progress}…` : ready.length ? `Publier ${plural(ready.length, "article")}` : "Aucun article coché"}</button>
          <p className="text-steel">{[`${plural(items.length, "photo")}, ${plural(groups.length, "article trouvé", "articles trouvés")}`, lost.length > 0 && `${lost.length} à placer`].filter(Boolean).join(", ")}</p>
          <button type="button" disabled={busy} onClick={() => { remove(new Set(items.map(item => item.id))); setPlaced({}); setChosen({}) }} className="lien min-h-[44px] text-sm sm:ml-auto">Tout retirer</button>
        </div>
      )}

      {lost.length > 0 && (
        <section aria-labelledby="perdues" className="panneau mt-5 border-l-4 border-l-[#c98a12]">
          <h2 id="perdues" className="text-xl">{plural(lost.length, "photo")} à placer</h2>
          <p className="mt-1 text-steel">Aucune référence du catalogue dans le nom du fichier. Tapez la référence ou le nom de l’article, ou retirez la photo.</p>
          <datalist id="articles">{data.products.map(item => <option key={item.id} value={optionOf(item)} />)}</datalist>
          <ul className="mt-4 grid gap-3 lg:grid-cols-2">
            {lost.map(item => (
              <li key={item.id} className="flex items-center gap-3 rounded-xl border border-line p-3">
                <Thumb item={item} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] text-steel" title={item.path}>{item.path}</p>
                  <input list="articles" aria-label={`Article de la photo ${item.path}`} placeholder="Référence ou nom" className="champ mt-1.5 h-11 w-full"
                    onChange={event => { const id = byOption.get(event.target.value); if (id) setPlaced(list => ({ ...list, [item.id]: id })) }} />
                </div>
                <button type="button" onClick={() => remove(new Set([item.id]))} aria-label={"Retirer " + item.path} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-red-800 hover:bg-mist"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {groups.length > 0 && (
        <ul className="mt-5 divide-y divide-line rounded-2xl border border-line bg-white">
          {groups.map(group => (
            <li key={group.key} className="p-4">
              <label className="flex cursor-pointer items-start gap-3">
                <input type="checkbox" checked={isOn(group)} disabled={busy} onChange={event => setChosen(list => ({ ...list, [group.key]: event.target.checked }))} className="mt-0.5 h-5 w-5 shrink-0 accent-[#13385c]" />
                <span className="min-w-0">
                  <span className="block font-display font-bold">{group.products[0].name}</span>
                  <span className="block text-[13px] text-steel [overflow-wrap:anywhere]">{group.products.map(product => [product.brand, "réf. " + (product.reference ?? product.sku)].filter(Boolean).join(" · ")).join(" ; ")}</span>
                </span>
              </label>
              <div className="ml-8 mt-2 flex flex-wrap gap-2">
                {!group.sure && <Badge tone="wait">À confirmer : début de référence seulement</Badge>}
                {group.existing > 0 && <Badge tone="wait">A déjà {plural(group.existing, "photo")} : cocher pour remplacer</Badge>}
                {group.products.length > 1 && <Badge tone="info">Même référence pour {group.products.length} articles</Badge>}
                {group.items.length > MAX && <Badge>{MAX} photos au plus : les suivantes ne partent pas</Badge>}
              </div>
              <ul className="ml-8 mt-3 flex flex-wrap gap-3">
                {group.items.map((item, position) => (
                  <li key={item.id} className={"w-[104px] rounded-xl border border-line p-1.5" + (position >= MAX ? " opacity-40" : "")}>
                    <Thumb item={item} large />
                    <div className="flex items-center justify-between">
                      {position > 0 ? <button type="button" disabled={busy} onClick={() => forward(group, position)} aria-label={`Avancer la photo ${item.path}`} className="grid h-11 w-11 place-items-center rounded-lg hover:bg-mist"><ArrowLeft className="h-4 w-4" aria-hidden="true" /></button>
                        : <span className="pl-1 text-xs text-steel">Principale</span>}
                      <button type="button" disabled={busy} onClick={() => remove(new Set([item.id]))} aria-label={`Retirer la photo ${item.path}`} className="grid h-11 w-9 place-items-center rounded-lg text-red-800 hover:bg-mist"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
                    </div>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}

      <Missing products={data.products} />
    </>
  )
}

function Picker({ icon: Icon, label, folder = false, disabled, onFiles }: { icon: typeof Upload; label: string; folder?: boolean; disabled: boolean; onFiles: (files: { file: File; path: string }[]) => void }) {
  return (
    <label className={"bouton bouton-contour cursor-pointer bg-white focus-within:outline focus-within:outline-[3px] focus-within:outline-[#528cc6]" + (folder ? " hidden lg:inline-flex" : "")}>
      <Icon className="h-4 w-4" aria-hidden="true" />{label}
      <input type="file" multiple disabled={disabled} accept={folder ? undefined : "image/png,image/jpeg,image/webp,image/avif"} className="sr-only" {...(folder ? { webkitdirectory: "" } : {})}
        onChange={event => { onFiles([...(event.target.files ?? [])].map(file => ({ file, path: file.webkitRelativePath || file.name }))); event.target.value = "" }} />
    </label>
  )
}

const Thumb = ({ item, large = false }: { item: Item; large?: boolean }) => (
  // eslint-disable-next-line @next/next/no-img-element
  <img src={item.url} alt={item.path} loading="lazy" className={(large ? "h-[84px] w-full" : "h-16 w-16 shrink-0 rounded-lg border border-line") + " bg-white object-contain"} />
)

/** La liste de ce qu’il reste à télécharger, par marque : c’est elle qui dit où aller chercher les photos. */
function Missing({ products }: { products: PhotoProduct[] }) {
  const missing = products.filter(item => !item.photos)
  const brands = [...new Set(missing.map(item => item.brand ?? "Sans marque"))].map(name => ({ name, count: missing.filter(item => (item.brand ?? "Sans marque") === name).length })).sort((a, b) => b.count - a.count)
  if (!missing.length) return <p className="panneau mt-6">Tous les articles ont au moins une photo.</p>
  return (
    <section aria-labelledby="manquantes" className="panneau mt-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 id="manquantes" className="text-xl">{plural(missing.length, "article")} sans photo, sur {products.length}</h2>
          <p className="mt-1 text-steel">Le fichier Excel donne, article par article, la référence à chercher et le nom à donner au fichier.</p></div>
        <button type="button" className={"bouton bouton-contour " + slim} onClick={() => void writeSheet(missing.map(item => ({
          "Marque": item.brand ?? "", "Référence": item.reference ?? "", "Nom": item.name, "Catégorie": item.category, "SKU": item.sku,
          "Nom du fichier": `${(item.reference ?? item.sku).split(/\s+\(/)[0].replace(/[^A-Za-z0-9]+/g, "-")}_1.jpg`,
        })), `ekwip-photos-manquantes-${new Date().toISOString().slice(0, 10)}.xlsx`)}>Exporter la liste en Excel</button>
      </div>
      <ul className="mt-4 flex flex-wrap gap-2">{brands.map(brand => <li key={brand.name} className="rounded-lg bg-mist px-3 py-1.5 text-sm"><b className="font-display">{brand.name}</b> <span className="tabular-nums text-steel">{brand.count}</span></li>)}</ul>
    </section>
  )
}
