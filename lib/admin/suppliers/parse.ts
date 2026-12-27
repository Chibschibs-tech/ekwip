import type { Issue, Offer, SupplierId } from "./model"
import { cleanText, normalizeReference } from "./reference"
import type { Cell, Sheet } from "./workbook"

/** Numéro de colonne de chaque rôle, à partir de 0. Référence, désignation et prix sont nécessaires ; un choix vide ignore la feuille. */
export type Role = "reference" | "designation" | "price" | "listPrice" | "availability" | "brand" | "family"
export type Columns = Partial<Record<Role, number>>
export type ColumnMaps = Record<string, Columns>
export type ParsedSheet = {
  name: string
  /** read : lue. unsure : colonnes à préciser. ignored : intercalaire ou page sans tableau de prix. */
  status: "read" | "unsure" | "ignored"
  problem: string
  header: string[]
  /** Les feuilles qui ont les mêmes colonnes partagent la même signature, donc les mêmes choix. */
  signature: string
  columns: Columns
  sample: string[][]
  offers: Offer[]
}

const plain = (cell: Cell | undefined) => (cell === null || cell === undefined ? "" : cell instanceof Date ? cell.toLocaleDateString("fr-FR") : cleanText(String(cell), 2000))
const simplify = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/%/g, " pourcent ").replace(/[^a-z0-9]+/g, " ").trim()

// ---- Colonnes ---------------------------------------------------------------

/** Rang de chaque intitulé : le plus petit l’emporte, deux colonnes de même rang demandent une réponse. */
function candidates(title: string): [Role | "net" | "plain" | "public" | "ttc", number][] {
  const h = simplify(title)
  if (!h) return []
  if (/\bttc\b/.test(h)) return [["ttc", 1]]
  if (/^(marque|brand|fabricant|constructeur)$/.test(h)) return [["brand", 1]]
  if (/(constructeur|fabricant|manufacturer|part (number|no)|\bp ?n\b|\bmpn\b)/.test(h) && /ref|code|part|\bp ?n\b|mpn/.test(h)) return [["reference", 1]]
  if (/^ref(erence)?s?( (article|produit|fournisseur))?$/.test(h)) return [["reference", 2]]
  if (/^(sku|code|code (article|produit))$/.test(h)) return [["reference", 3]]
  if (/pourcent|taux|^remise$/.test(h)) return []
  if (/\b(prix|tarif|pu|montant)\b/.test(h)) {
    if (/revendeur|remise|\bnet\b|achat|votre|special|promo/.test(h)) return [["net", 1]]
    if (/public|catalogue|conseille|liste|brut|\bbase\b/.test(h)) return [["public", 1]]
    return [["plain", 1]]
  }
  if (/^(designation|libelle)/.test(h)) return [["designation", 1]]
  if (/description|intitule|^(nom|nom du produit|produit|article)$/.test(h)) return [["designation", 2]]
  if (/dispo|\bstock\b/.test(h)) return [["availability", 1]]
  if (/^(statut|etat)$/.test(h)) return [["availability", 2]]
  if (/^(famille|categorie|gamme|rubrique)/.test(h)) return [["family", 1]]
  return []
}

export function recognizeColumns(header: string[]): { columns: Columns; problem: string; known: number } {
  const found = new Map<string, { index: number; rank: number }[]>()
  header.forEach((title, index) => candidates(title).forEach(([role, rank]) => found.set(role, [...(found.get(role) ?? []), { index, rank }])))
  const pick = (role: string) => {
    const list = found.get(role) ?? []
    const best = list.filter(item => item.rank === Math.min(...list.map(other => other.rank)))
    return { index: best[0]?.index, several: best.length > 1 }
  }
  const columns: Columns = {}, problems: string[] = []
  const role = (name: Role, label = "") => {
    const { index, several } = pick(name)
    if (index !== undefined) columns[name] = index
    if (label && index === undefined) problems.push(label + " non trouvée")
    if (label && several) problems.push("plusieurs colonnes possibles pour « " + label.toLowerCase() + " »")
  }
  role("reference", "Référence")
  role("designation", "Désignation")
  for (const name of ["availability", "brand", "family"] as const) role(name)

  // Le prix d’achat est le prix remisé s’il existe, sinon l’unique « Prix HT ». Jamais un prix public ni un prix TTC.
  const net = pick("net"), single = pick("plain"), open = pick("public")
  const price = net.index !== undefined ? net : single
  if (price.index !== undefined) columns.price = price.index
  if (price.several) problems.push("plusieurs colonnes de prix possibles")
  if (price.index === undefined) problems.push(open.index !== undefined ? "seul un prix public a été trouvé" : found.has("ttc") ? "seul un prix TTC a été trouvé" : "prix d’achat HT non trouvé")
  const list = open.index ?? (net.index !== undefined ? single.index : undefined)
  if (list !== undefined) columns.listPrice = list
  const known = [columns.reference, columns.designation, columns.price ?? open.index ?? pick("ttc").index].filter(index => index !== undefined).length
  return { columns, problem: problems.join(", "), known }
}

const complete = (columns: Columns | undefined): columns is Columns & Record<"reference" | "designation" | "price", number> =>
  columns?.reference !== undefined && columns.designation !== undefined && columns.price !== undefined

const filled = (row: Cell[]) => row.filter(cell => plain(cell) !== "").length

// ---- Feuilles ---------------------------------------------------------------

export function analyzeBook(sheets: Sheet[], maps: ColumnMaps = {}): ParsedSheet[] {
  const parsed = sheets.map(sheet => analyzeSheet(sheet, maps))
  // Aucune feuille reconnue : mieux vaut poser la question que d’ignorer tout le fichier.
  if (!parsed.some(sheet => sheet.status !== "ignored")) {
    for (const sheet of parsed) if (sheet.sample.length > 1) Object.assign(sheet, { status: "unsure", problem: "colonnes non reconnues" })
  }
  return parsed
}

export function analyzeSheet({ name, rows }: Sheet, maps: ColumnMaps = {}): ParsedSheet {
  let headerIndex = -1, best = { columns: {} as Columns, problem: "", known: 0 }
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const guess = recognizeColumns(rows[i].map(plain))
    if (guess.known > best.known) { best = guess; headerIndex = i }
  }
  // Moins de deux colonnes reconnues : pas un intitulé, mais peut-être une phrase qui contient « prix ».
  if (best.known < 2) { headerIndex = rows.slice(0, 15).findIndex(row => filled(row) >= 3 && row.every(cell => typeof cell !== "number")); best = { columns: {}, problem: "", known: 0 } }

  const header = (rows[headerIndex] ?? []).map(plain)
  while (header.at(-1) === "") header.pop()
  const width = Math.max(header.length, ...rows.slice(0, 40).map(row => row.length), 0)
  const signature = (header.length ? header.map(simplify).join("|") : "sans intitulé, " + width + " colonnes").slice(0, 300)
  const body = rows.slice(headerIndex + 1)
  const title = cleanText(rows.slice(0, Math.max(headerIndex, 0)).map(row => row.map(plain).find(Boolean)).find(Boolean) ?? "", 255)
  const sheet: ParsedSheet = {
    name, header, signature, columns: maps[signature] ?? best.columns, problem: "", status: "read", offers: [],
    sample: body.filter(row => filled(row) >= 3).slice(0, 4).map(row => row.map(cell => plain(cell).slice(0, 90))),
  }
  const chosen = maps[signature]
  if (chosen ? complete(chosen) : complete(best.columns) && !best.problem) {
    sheet.offers = readOffers(body, headerIndex + 2, sheet.columns, name, title || name, header)
    return sheet
  }
  return !chosen && best.known >= 2 && sheet.sample.length ? { ...sheet, status: "unsure", problem: best.problem } : { ...sheet, status: "ignored" }
}

const FORMULA = /^[=@]|^[+-][A-Z]+[(!|]/i

function readOffers(rows: Cell[][], firstRow: number, columns: Columns, sheet: string, title: string, header: string[]): Offer[] {
  const cell = (row: Cell[], role: Role) => (columns[role] === undefined ? null : row[columns[role]] ?? null)
  const text = (row: Cell[], role: Role, max = 255) => cleanText(plain(cell(row, role)), max)
  const readPrice = priceReader(rows.map(row => cell(row, "price")))
  const readList = priceReader(rows.map(row => cell(row, "listPrice")))
  const titles = header.map(simplify).join("|")
  const offers: Offer[] = []
  let section = ""
  rows.forEach((row, index) => {
    const count = filled(row)
    if (count === 0) return
    // Une seule case remplie : un sous-titre (« HP 15 », « Imprimantes A4 »), pas un produit.
    if (count === 1) { section = cleanText(row.map(plain).find(Boolean)!, 255); return }
    if (titles && row.map(plain).map(simplify).join("|").replace(/\|+$/, "") === titles) return // intitulés répétés

    let { reference, issue } = readReference(cell(row, "reference"))
    let designation = text(row, "designation", 2000)
    let price = readPrice(cell(row, "price"))
    const listPrice = readList(cell(row, "listPrice"))
    // Sans prix remisé sur la ligne, le produit est au prix de la liste.
    if (price === "nc" && plain(cell(row, "price")) === "" && typeof listPrice === "number") price = listPrice
    if (price === "bad") issue ??= "prix"
    if (!designation) issue ??= "designation"
    if ([cell(row, "reference"), cell(row, "designation"), cell(row, "price")].some(value => typeof value === "string" && FORMULA.test(value.trim()))) {
      issue = "formule"
      if (FORMULA.test(designation)) designation = ""
      if (FORMULA.test(reference)) reference = ""
    }
    const availability = text(row, "availability", 100)
    offers.push({
      sheet, row: firstRow + index, reference, designation, issue,
      brand: text(row, "brand", 100) || null, family: text(row, "family") || title || null, section: section || null,
      price: typeof price === "number" && issue !== "formule" ? price : null, listPrice: typeof listPrice === "number" ? listPrice : null,
      availability: availability || null, available: readAvailability(availability),
    })
  })
  return offers
}

function readReference(cell: Cell): { reference: string; issue: Issue | null } {
  if (cell instanceof Date) return { reference: "", issue: "reference-date" }
  if (typeof cell === "number" && !Number.isSafeInteger(cell) && Math.abs(cell) > 1e9) return { reference: "", issue: "reference-nombre" }
  const reference = cleanText(plain(cell), 100)
  if (/^\d([.,]\d+)?E\+\d{1,3}$/i.test(reference)) return { reference, issue: "reference-nombre" }
  return { reference, issue: normalizeReference(reference).length < 2 ? "reference" : null }
}

/** null : l’information manque ou n’est pas tranchée (« Sur commande », « Arrivage »). */
export function readAvailability(text: string): boolean | null {
  const value = simplify(text)
  if (!value) return null
  if (/^\d+$/.test(value)) return Number(value) > 0
  if (/rupture|epuise|indispo|non dispo|pas (en )?stock|hors stock|^non$|fin de (vie|serie)/.test(value)) return false
  return /^dispo|en stock|^oui$/.test(value) ? true : null
}

const NOT_GIVEN = /^(n\.?\s?[cd]\.?|n\/[acd]|non communiqu[ée]|(nous )?consulter|sur (demande|devis)|-+)?$/i
const TOO_MUCH = 10_000_000

/**
 * « 1.234 » vaut 1 234 dans un fichier français et 1,234 dans un fichier anglais. La colonne entière
 * tranche ; si elle se contredit, le prix est déclaré illisible plutôt que deviné.
 */
export function priceReader(column: Cell[]): (cell: Cell) => number | "nc" | "bad" {
  const tidy = (text: string) => text.replace(/[\s\u00a0\u202f']|dhs?\b|mad\b|\bht\b/gi, "")
  const texts = column.filter((cell): cell is string => typeof cell === "string").map(tidy)
  const decimal = { ",": texts.some(text => /,\d{1,2}$/.test(text)), ".": texts.some(text => /\.\d{1,2}$/.test(text)) }
  const amount = (value: number) => (!Number.isFinite(value) || value < 0 || value >= TOO_MUCH ? "bad" : value === 0 ? "nc" : Math.round(value * 100) / 100)

  return cell => {
    if (cell === null) return "nc"
    if (typeof cell === "number") return amount(cell)
    if (typeof cell !== "string") return "bad"
    if (NOT_GIVEN.test(cleanText(cell, 100))) return "nc"
    const text = tidy(cell)
    if (!/^\d[\d.,]*$/.test(text)) return "bad"
    const last = Math.max(text.lastIndexOf(","), text.lastIndexOf("."))
    if (last < 0) return amount(Number(text))
    const separator = text[last] as "," | ".", other = separator === "," ? "." : ",", parts = text.split(separator)
    const thousands = /^\d{1,3}$/.test(parts[0]) && parts[0] !== "0" && parts.slice(1).every(part => /^\d{3}$/.test(part))
    if (text.includes(other)) {
      // « 1.234,50 » : le dernier signe est la décimale, l’autre sépare des milliers complets.
      return parts.length === 2 && /^\d+$/.test(parts[1]) && /^\d{1,3}([.,]\d{3})+$/.test(parts[0]) ? amount(Number(parts[0].replaceAll(other, "") + "." + parts[1])) : "bad"
    }
    if (thousands && (parts.length > 2 || !decimal[separator])) return amount(Number(parts.join("")))
    return parts.length === 2 && parts[1] !== "" && !thousands ? amount(Number(parts.join("."))) : "bad"
  }
}

// ---- Fichier : fournisseur, contenu, date -----------------------------------

export function guessSupplier(fileName: string, sheets: Pick<ParsedSheet, "header" | "name">[]): SupplierId | null {
  const text = simplify([fileName, ...sheets.map(sheet => sheet.name)].join(" "))
  if (/disway/.test(text)) return "disway"
  if (/joutech|tarifs? revendeurs?/.test(text)) return "joutech"
  return sheets.some(sheet => sheet.header.some(title => /prix revendeur/.test(simplify(title)))) ? "joutech" : null
}

export function guessSeries(fileName: string, supplier: SupplierId | null, sheets: Pick<ParsedSheet, "name">[]): string {
  if (supplier !== "joutech") return "general"
  // Un fichier de 40 feuilles contient aussi des consommables : son nom seul compte alors.
  const text = simplify([fileName, ...(sheets.length <= 4 ? sheets.map(sheet => sheet.name) : [])].join(" "))
  if (/consommable|toner|cartouche|\bencres?\b/.test(text)) return "consommables"
  if (/\b(mac|macbook|imac|apple|ipad)\b/.test(text)) return "apple"
  if (/cameras?|surveillance|cctv/.test(text)) return "cameras"
  return "general"
}

const MONTHS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"]

/** Date de la liste, lue dans le nom du fichier ou les premières lignes, sinon date d’enregistrement du fichier. Jamais dans le futur. */
export function guessDate(texts: string[], modified: Date, now = new Date()): string {
  const iso = (year: number, month: number, day: number) => {
    const date = new Date(Date.UTC(year < 100 ? 2000 + year : year, month - 1, day))
    return date.getUTCMonth() === month - 1 && date.getUTCFullYear() >= 2020 && date <= now ? date.toISOString().slice(0, 10) : null
  }
  for (const raw of texts) {
    const text = simplify(raw)
    const ymd = /(?:^|\D)(20\d{2}) ?(\d{2}) ?(\d{2})(?!\d)/.exec(text)
    const dmy = /(?:^|\D)(\d{1,2}) (\d{1,2}) (20\d{2}|\d{2})(?!\d)/.exec(text) ?? /(?:^|\D)(\d{2})(\d{2})(20\d{2})(?!\d)/.exec(text)
    const named = new RegExp(`(?:(\\d{1,2}) )?(${MONTHS.join("|")}) (20\\d{2})`).exec(text)
    const date = (dmy && iso(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]))) || (ymd && iso(Number(ymd[1]), Number(ymd[2]), Number(ymd[3])))
      || (named && iso(Number(named[3]), MONTHS.indexOf(named[2]) + 1, Number(named[1] ?? 1)))
    if (date) return date
  }
  return (modified <= now ? modified : now).toISOString().slice(0, 10)
}
