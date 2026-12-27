import { parseCsv } from "../../../components/admin/sheet"

export type Cell = string | number | boolean | Date | null
export type Sheet = { name: string; rows: Cell[][] }

export const LIMITS = {
  fileBytes: 20 * 1024 * 1024, unpackedBytes: 150 * 1024 * 1024, entries: 3000,
  sheets: 120, rows: 20_000, columns: 60, cells: 4_000_000,
}
export class FileError extends Error {}

/**
 * Lit toutes les feuilles d’une liste de prix, dans le navigateur. L’extension ne suffit pas : le contenu est
 * vérifié, puis la taille réelle une fois décompressé, avant de confier le fichier à la bibliothèque Excel.
 */
export async function readWorkbook(name: string, data: ArrayBuffer): Promise<Sheet[]> {
  const bytes = new Uint8Array(data)
  if (bytes.length === 0) throw new FileError("Ce fichier est vide.")
  if (bytes.length > LIMITS.fileBytes) throw new FileError("Fichier trop lourd : 20 Mo au maximum. Retirez les images ou séparez les feuilles.")
  if (startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0])) {
    throw new FileError("Ancien format Excel ou fichier protégé par un mot de passe. Ouvrez-le, puis enregistrez-le au format .xlsx sans mot de passe.")
  }
  const zipped = startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])
  if (/\.csv$/i.test(name) && !zipped) return [{ name: name.replace(/\.csv$/i, "").slice(0, 100), rows: readCsv(bytes) }]
  if (!/\.xlsx$/i.test(name) || !zipped) throw new FileError("Format non reconnu. Formats acceptés : .xlsx et .csv.")

  await checkArchive(bytes)
  const { default: readExcelFile } = await import("read-excel-file/universal")
  let book: { sheet: string; data: Cell[][] }[]
  try { book = await readExcelFile(data) as typeof book } catch { throw new FileError("Ce fichier Excel est abîmé ou incomplet. Ouvrez-le, enregistrez-le à nouveau, puis réessayez.") }
  const sheets = book.map(({ sheet, data: rows }) => ({ name: sheet.trim().slice(0, 100), rows }))
  checkRows(sheets.reduce((sum, sheet) => sum + sheet.rows.length, 0))
  return sheets.map(sheet => ({ ...sheet, rows: sheet.rows.map(row => row.slice(0, LIMITS.columns)) }))
}

const startsWith = (bytes: Uint8Array, signature: number[]) => signature.every((value, index) => bytes[index] === value)
function checkRows(count: number) {
  if (count > LIMITS.rows) throw new FileError(`Trop de lignes : ${LIMITS.rows.toLocaleString("fr-FR")} au maximum par fichier.`)
}

function readCsv(bytes: Uint8Array): Cell[][] {
  if (bytes.subarray(0, 100_000).includes(0)) throw new FileError("Ce fichier n’est pas un CSV lisible. Enregistrez-le au format .xlsx.")
  let text: string
  // Excel enregistre souvent les CSV français en Windows-1252.
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes) } catch { text = new TextDecoder("windows-1252").decode(bytes) }
  // Un titre peut précéder les colonnes : le bon séparateur est celui qui découpe le mieux une des premières lignes.
  const head = text.replace(/^\uFEFF/, "").split("\n", 15)
  const [best] = [";", "\t", ","].map(char => ({ char, count: Math.max(...head.map(line => line.split(char).length)) })).sort((a, b) => b.count - a.count)
  const rows = parseCsv(text, preferHeader(head) ?? best.char)
  checkRows(rows.length)
  return rows.map(row => row.slice(0, LIMITS.columns).map(cell => (cell.trim() === "" ? null : cell)))
}

/** La ligne des colonnes contient « référence » ou « désignation » : ses séparateurs sont plus sûrs que ceux des désignations. */
function preferHeader(lines: string[]) {
  const header = lines.find(line => /r[ée]f|part ?number|sku/i.test(line) && /d[ée]signation|libell[ée]|description|article|produit|prix/i.test(line))
  if (!header) return null
  const [best] = [";", "\t", ","].map(char => ({ char, count: header.split(char).length })).sort((a, b) => b.count - a.count)
  return best.count > 1 ? best.char : null
}

/**
 * Un fichier .xlsx est une archive : quelques kilo-octets peuvent en cacher des milliers de méga. Les parties lues par
 * la bibliothèque sont décompressées une première fois au fil de l’eau, et tout s’arrête dès que la limite est passée.
 * La taille annoncée par l’archive n’est jamais crue.
 */
async function checkArchive(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const broken = () => new FileError("Ce fichier Excel est abîmé ou incomplet.")
  let end = bytes.length - 22
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--
  if (end < 0) throw broken()
  const entries = view.getUint16(end + 10, true)
  let offset = view.getUint32(end + 16, true)
  if (entries > LIMITS.entries) throw new FileError("Ce fichier contient trop d’éléments pour une liste de prix.")

  let unpacked = 0, sheets = 0, cells = 0
  for (let i = 0; i < entries; i++) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) throw broken()
    const method = view.getUint16(offset + 10, true), packed = view.getUint32(offset + 20, true)
    const nameLength = view.getUint16(offset + 28, true), extra = view.getUint16(offset + 30, true) + view.getUint16(offset + 32, true)
    const local = view.getUint32(offset + 42, true)
    const path = new TextDecoder().decode(bytes.subarray(offset + 46, offset + 46 + nameLength))
    offset += 46 + nameLength + extra
    if (!/\.xml(\.rels)?$/.test(path)) continue // images et autres : jamais lues
    if (local + 30 > bytes.length || (method !== 0 && method !== 8)) throw broken()
    const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
    const content = bytes.subarray(start, start + packed)
    const isSheet = /^xl\/worksheets\/[^/]+\.xml$/.test(path)
    if (isSheet && ++sheets > LIMITS.sheets) throw new FileError(`Trop de feuilles : ${LIMITS.sheets} au maximum.`)

    const extent = sheetExtent()
    const text = new TextDecoder()
    const count = (chunk: Uint8Array) => {
      unpacked += chunk.length
      if (unpacked > LIMITS.unpackedBytes) throw new FileError("Ce fichier est anormalement volumineux une fois ouvert. Il a été refusé.")
      if (isSheet) extent.read(text.decode(chunk, { stream: true }))
    }
    if (method === 0) count(content)
    else await inflate(content, count, broken)
    cells += extent.area()
    if (cells > LIMITS.cells) throw new FileError("Une feuille contient des cellules très loin du tableau. Supprimez les lignes et colonnes inutiles, puis réessayez.")
  }
  if (!sheets) throw broken()
}

async function inflate(content: Uint8Array, count: (chunk: Uint8Array) => void, broken: () => Error) {
  if (typeof DecompressionStream === "undefined") throw new FileError("Ce navigateur est trop ancien pour lire un fichier Excel. Mettez-le à jour ou utilisez un fichier .csv.")
  const reader = new Blob([content as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader()
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return
      count(value)
    }
  } catch (error) {
    await reader.cancel().catch(() => {})
    throw error instanceof FileError ? error : broken()
  }
}

/** Étendue des cellules remplies : une seule valeur en XFD1048576 ferait réserver des milliards de cases. */
function sheetExtent() {
  let rows = 0, filled = 0, columns = 0, rest = ""
  return {
    read(chunk: string) {
      const text = rest + chunk
      for (const [, column, row] of text.matchAll(/<c r="([A-Z]{1,3})(\d{1,7})(?:"|"[^<>]*[^/<>])>/g)) {
        filled = Math.max(filled, Number(row))
        columns = Math.max(columns, [...column].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0))
      }
      for (const [, row] of text.matchAll(/<row r="(\d{1,7})"/g)) rows = Math.max(rows, Number(row))
      rest = text.slice(-200)
    },
    area: () => filled * columns + rows / 4, // une ligne vide mais mise en forme coûte peu
  }
}
