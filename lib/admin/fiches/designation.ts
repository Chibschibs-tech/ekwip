import { splitSupplierReference } from "../../catalogue/text"
import { capacity, kindOf, processor, system, type Attributes } from "./mapping"
import type { Sheet } from "./parse"

/**
 * Compare la fiche du fabricant à la désignation du distributeur : mémoire, stockage, processeur, système et taille d’écran.
 * Une même gamme se décline par pays : en cas d’écart, la désignation l’emporte et le produit est signalé.
 */
export type Conflict = { name: string; designation: string; source: string }

const MEMORY = [
  /\b(\d{1,3})\s?(?:Go|GB|G)\b(?=[^,;/|]{0,24}\b(?:LP)?DDR\d|\s*(?:de\s+)?(?:RAM|m[ée]moire))/i,
  /\b(?:RAM|m[ée]moire(?: vive)?)\s*:?\s*(\d{1,3})\s?(?:Go|GB)\b/i,
  /\b(\d{1,3})\s?(?:Go|GB)\s?,\s?(?:\d\s?x\s?\d{1,2}\s?(?:Go|GB)\s?,?\s?)?(?:LP)?DDR\d/i,
]
const DISKS = [
  /\b(\d{3,4}|[1-8])\s?(Go|GB|To|TB|T)(?=\s?SSD|\b[^,;/|+]{0,30}\b(?:SSD|HDD|NVMe|M[.,]2|PCIe|SATA|eMMC|disque))/gi,
  /\b(?:SSD|NVMe)\s?(\d{3}|[1-8])\s?(Go|GB|To|TB)\b/gi,
]

export function readDesignation(name: string, description: string | null) {
  const text = (splitSupplierReference(description).text || name).replace(/[®™©]|\((?:r|tm)\)/gi, "").replace(/[\u2010-\u2012]/g, "-").replace(/\s+/g, " ")
  const ram = MEMORY.map(pattern => pattern.exec(text)?.[1]).find(Boolean)
  const disks = [...new Set(DISKS.flatMap(pattern => [...text.matchAll(pattern)]).map(match => capacity(`${match[1]} ${/^t/i.test(match[2]) ? "To" : "Go"}`)!))]
  const chip = /\bCore\W{0,3}(?:(?:Processor|Processeur)\s*)?(i[3579])\s?-?\s?([a-z]?\d{3,5}[a-z]{0,2}\d?)\b/i.exec(text) ?? /\b(i[3579])\s?-\s?(\d{4,5}[a-z]{0,2}\d?)\b/i.exec(text)
    ?? /\b(Ultra [3579])\s?(?:Processor\s*)?-?\s?(\d{3}[a-z]{0,2})\b/i.exec(text) ?? /\bCore\W{0,3}([3579])\s?-?\s?(\d{3}[a-z]{0,2})\b/i.exec(text)
  const ryzen = /\bRyzen\W{0,3}((?:AI\s*)?\d)\s*(?:PRO\s*)?(\d{3,4}[a-z]{0,2})\b/i.exec(text)
  const os = /\bfree\s?dos\b/i.exec(text)?.[0] ?? /\bubuntu\b/i.exec(text)?.[0] ?? /\bwindows\s?1[01]\s?(?:pro|home|famille)/i.exec(text)?.[0].replace(/windows\s?(1[01])\s?/i, "Windows $1 ")
  const inches = /\b([1-3]\d(?:[.,]\d{1,2})?)\s?(?:''|"|”|″|(?:pouces|inch)\b)/i.exec(text)?.[1]
  return {
    ram: ram ? capacity(ram + " Go") : undefined,
    // Deux disques ou plus : la capacité totale n’est pas comparable.
    storage: disks.length === 1 ? disks[0] : undefined,
    processor: chip ? processor("Intel Core " + chip[1]) : ryzen ? processor("AMD Ryzen " + ryzen[1].replace(/\s*(\d)$/, " $1").trim()) : undefined,
    model: (chip ?? ryzen)?.[2].toUpperCase(),
    system: system(os?.replace(/free\s?dos/i, "FreeDOS")),
    screen: inches?.replace(".", ",").replace(/,0$/, ""),
  }
}

export function compare(product: { name: string; description: string | null }, sheet: Sheet, attributes: Attributes) {
  const conflicts: Conflict[] = []
  const groups = new Set<number>()
  const kept = { ...attributes }
  const kind = kindOf(sheet.category)
  if (kind !== "computer" && kind !== "monitor") return { attributes: kept, conflicts, groups, unread: [] as string[] }
  const said = readDesignation(product.name, product.description)
  const differ = (id: string, name: string, designation: string, source: string, hidden: number[]) => {
    conflicts.push({ name, designation, source })
    hidden.forEach(group => groups.add(group))
    // La valeur de la désignation est lue par lib/catalogue/specs.ts : celle d’Icecat n’est pas enregistrée.
    delete kept[id]
  }
  // « 24 pouces » pour 23,8 est un arrondi, pas un écart.
  const screen = attributes["attr-screen"]?.replace(" pouces", "")
  const size = (text: string) => Number(text.replace(",", "."))
  if (said.screen && screen && Math.abs(size(said.screen) - size(screen)) > 0.5) {
    differ("attr-screen", "Taille d’écran", said.screen + " pouces", screen + " pouces", [5])
    for (const key of ["attr-resolution", "attr-refresh", "attr-panel"]) delete kept[key]
  }
  if (kind === "monitor") return { attributes: kept, conflicts, groups, unread: said.screen && screen ? [] : ["la taille d’écran"] }
  const os = attributes["attr-os"]
  if (said.system && os && said.system !== os) differ("attr-os", "Système", said.system, os, [90])
  const ram = attributes["attr-ram"]
  if (said.ram && ram && said.ram !== ram) differ("attr-ram", "Mémoire RAM", said.ram, ram, [3])
  const storage = attributes["attr-storage"]
  if (said.storage && storage && !storage.startsWith(said.storage + " ")) differ("attr-storage", "Stockage", said.storage, storage, [47])
  const model = sheet.groups.flatMap(group => group.features).find(feature => feature.id === 47)?.value.toUpperCase().replace(/^I[3579]-?/, "").replace(/[^A-Z0-9]/g, "")
  const family = attributes["attr-processor"]
  const otherFamily = said.processor && family && said.processor !== family
  const otherModel = said.model && model && said.model !== model
  if (otherFamily || otherModel) {
    const label = (name: string | undefined, number: string | undefined) => [name, number].filter(Boolean).join(" ")
    differ("attr-processor", "Processeur", label(said.processor, said.model), label(family, model), [1, 183, 306, 163])
    delete kept["attr-gpu"]
  }
  // Illisible d’un côté ou de l’autre : l’administrateur sait que la comparaison n’a pas eu lieu.
  const unread = [[said.ram && ram, "la mémoire"], [said.storage && storage, "le stockage"], [(said.processor && family) || (said.model && model), "le processeur"]]
    .filter(([compared]) => !compared).map(([, name]) => name as string)
  return { attributes: kept, conflicts, groups, unread }
}
