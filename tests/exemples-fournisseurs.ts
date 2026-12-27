/**
 * Listes de prix inventées, au format de celles que Joutech et Disway remettent à leurs revendeurs.
 * Aucune référence, aucun prix et aucune désignation ne vient d’une vraie liste.
 */
import writeExcelFile from "write-excel-file/node"

export type Value = string | number | null
export type Book = { sheet: string; data: Value[][] }[]
export type Known = { reference: string; designation: string; cost: number }

/** Suite pseudo-aléatoire reproductible (mulberry32). */
export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296
  }
}
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"

const FAMILIES: [string, string, string[], (n: number) => string][] = [
  ["PC Bureau HP", "ORDINATEURS DE BUREAU HP", ["HP PRO TOWER", "HP ELITE MINI"], n => `HP Pro Tower ${400 + n} G9, Intel Core i5-13400, 8 Go DDR4, 512 Go SSD, sans écran`],
  ["PC Portables DELL", "ORDINATEURS PORTABLES DELL", ["PC PORTABLES CORPORATE"], n => `Dell Latitude ${3000 + n}, Intel Core i7-1355U (12 Mo de cache, 10 cœurs), 16 Go DDR5, 512 Go SSD, 15,6 pouces FHD`],
  ["PC PORTABLE HP COMMERCIAL", "ORDINATEURS PORTABLES HP COMMERCIAL", ["HP 250", "HP ELITEBOOK"], n => `HP ProBook ${440 + n} G10, Intel Core i5-1335U, 8 Go DDR4, 256 Go SSD, 14 pouces`],
  ["IMPRESSION ET IMAGERIE EPSON", "IMPRESSION ET IMAGERIE EPSON", ["Imprimantes AiO Smart Jet d'encre A4", "Consommables"], n => `EPSON EcoTank L${3000 + n} multifonction à réservoir d’encre A4 Wi-Fi`],
  ["Pts Réseau TP-LINK", "PRODUITS RESEAU TP-LINK", ["Points d’accès"], n => `TP-LINK EAP${600 + n} point d’accès Wi-Fi 6 plafonnier`],
  ["ONDULEURS", "ONDULEURS", ["APC", "EATON"], n => `APC Easy UPS ${600 + n} VA, 230 V, 4 prises`],
  ["ACCESS LOGITECH", "ACCESSOIRES LOGITECH", ["Souris", "Claviers"], n => `LOGITECH M${200 + n} souris sans fil, noir`],
]

const reference = (next: () => number) => {
  const letter = () => LETTERS[Math.floor(next() * LETTERS.length)], digits = (n: number) => String(Math.floor(next() * 10 ** n)).padStart(n, "0")
  switch (Math.floor(next() * 5)) {
    case 0: return letter() + digits(1) + letter() + digits(2) + letter() + letter()
    case 1: return digits(3) + "-" + digits(6)
    case 2: return "99" + digits(11)
    case 3: return "ZZ" + digits(4) + "_" + letter() + digits(2) + "/" + letter()
    default: return "Q" + digits(3) + "." + digits(2) + letter()
  }
}

/** Environ `rows` lignes : pages de garde, sous-titres, espaces parasites, références numériques, prix « NC ». */
export function joutechBook({ rows = 1500, seed = 7, known = [] as Known[] } = {}): Book {
  const next = random(seed), used = new Set<string>(), sheets = FAMILIES.map(([sheet, title, sections]) => ({ sheet, title, sections, lines: [] as Value[][] }))
  const fresh = () => { let value = reference(next); while (used.has(value)) value = reference(next); used.add(value); return value }
  for (let i = 0; i < rows; i++) {
    const index = i % FAMILIES.length, mine = known[i]
    const raw = mine?.reference ?? fresh()
    // Excel garde un code-barres comme un nombre ; Joutech laisse des espaces à la fin.
    const cell = /^[1-9]\d{8,14}$/.test(raw) ? Number(raw) : raw + (i % 3 === 0 ? "  " : "")
    const price = mine?.cost ?? Math.round((80 + next() * 12_000) * 100) / 100
    sheets[index].lines.push([cell, mine?.designation ?? FAMILIES[index][3](i), i % 41 === 40 ? "NC" : price])
  }
  const cover: Value[][] = [[], [null, "LISTE INVENTEE POUR LES ESSAIS"], [null, "Prix en dirhams hors taxes"]]
  return [
    { sheet: "ACCUEIL", data: cover }, { sheet: "PC BUREAU", data: [[null, "PC BUREAU"]] },
    ...sheets.map(({ sheet, title, sections, lines }) => {
      const half = Math.ceil(lines.length / sections.length)
      return { sheet, data: [[null, title], ["Référence", "Désignation", "Prix Revendeur HT"], ...sections.flatMap((section, i): Value[][] => [[section], ...lines.slice(i * half, (i + 1) * half)])] as Value[][] }
    }),
  ]
}

/** Liste Disway supposée : désignation avant la référence, prix public et prix remisé, décimales françaises. */
export function diswayRows({ rows = 300, seed = 21, known = [] as Known[] } = {}): string[][] {
  const next = random(seed), french = (value: number) => value.toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, " ")
  const lines = Array.from({ length: rows }, (_, i) => {
    const mine = known[i], net = mine?.cost ?? Math.round((100 + next() * 9000) * 100) / 100
    return [mine?.designation ?? `Lenovo ThinkPad E${14 + (i % 3)} Gen ${1 + (i % 6)}, essai ${i}, 16 Go, 512 Go SSD`, mine?.reference ?? "21" + reference(next), i % 9 === 8 ? "Rupture" : "Disponible",
      french(net * 1.25), french(net), "20 %", i % 2 ? "LENOVO" : "HP", "12 mois"]
  })
  return [["Désignation", "Référence", "Disponibilité", "Prix HT", "Prix HT remisé", "% Remise", "Marque", "Garantie"], ...lines]
}

const PIXEL = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64")
export async function toXlsx(book: Book): Promise<Buffer> {
  const image = { content: PIXEL, contentType: "image/png", width: 40, height: 40, dpi: 96, anchor: { row: 1, column: 1 } }
  return writeExcelFile(book.map(({ sheet, data }, index) => ({
    sheet, data: data.map(row => row.map(value => (value === null ? null : { value }))), ...(index === 0 ? { images: [image] } : {}),
  })) as never).toBuffer()
}
export const toCsv = (rows: string[][], separator = ";") =>
  rows.map(row => row.map(value => (/[";,\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value)).join(separator)).join("\r\n")
/** ArrayBuffer indépendant, comme celui d’un fichier choisi dans le navigateur. */
export const bytes = (content: Buffer | string) => { const copy = new Uint8Array(Buffer.from(content)); return copy.buffer as ArrayBuffer }
