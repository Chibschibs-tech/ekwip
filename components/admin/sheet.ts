"use client"

import type { SheetData } from "write-excel-file/browser"
import type { SheetRow } from "@/lib/admin/products"

type Cell = string | number | boolean | Date | null

/** Lit un fichier Excel ou CSV dans le navigateur ; la première ligne donne le nom des colonnes. */
export async function readSheet(file: File): Promise<SheetRow[]> {
  let table: Cell[][]
  if (/\.csv$/i.test(file.name)) table = parseCsv(await readTextFile(file))
  else if (/\.xlsx$/i.test(file.name)) {
    const { readSheet: read } = await import("read-excel-file/browser")
    table = (await read(file)) as Cell[][]
  } else throw new Error("Formats acceptés : .xlsx et .csv. Un ancien fichier .xls doit être réenregistré en .xlsx.")
  const [header, ...lines] = table
  if (!header) return []
  const names = header.map(cell => String(cell ?? "").trim())
  return lines.map(line => Object.fromEntries(names.flatMap((name, index) => (name ? [[name, plain(line[index])]] : []))))
}

const plain = (cell: Cell | undefined) => (cell instanceof Date ? cell.toISOString() : cell ?? null)

async function readTextFile(file: File) {
  const bytes = await file.arrayBuffer()
  // Excel enregistre souvent les CSV français en Windows-1252.
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes) } catch { return new TextDecoder("windows-1252").decode(bytes) }
}

/** Séparateur le plus fréquent de la première ligne : point-virgule, tabulation ou virgule. */
function guessSeparator(text: string) {
  const firstLine = text.slice(0, text.indexOf("\n") + 1 || undefined)
  return [";", "\t", ","].map(char => ({ char, count: firstLine.split(char).length })).sort((a, b) => b.count - a.count)[0].char
}

export function parseCsv(source: string, separator?: string): string[][] {
  const text = source.replace(/^\uFEFF/, "")
  separator ??= guessSeparator(text)
  const rows: string[][] = []
  let row: string[] = [], cell = "", quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (quoted) {
      if (char !== '"') cell += char
      else if (text[i + 1] === '"') { cell += '"'; i++ } else quoted = false
    } else if (char === '"' && cell === "") quoted = true
    else if (char === separator) { row.push(cell); cell = "" }
    else if (char === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = "" }
    else cell += char
  }
  if (cell || row.length) { row.push(cell.replace(/\r$/, "")); rows.push(row) }
  return rows.filter(line => line.some(value => value.trim() !== ""))
}

export async function writeSheet(rows: Record<string, string | number>[], name: string) {
  const { default: write } = await import("write-excel-file/browser")
  const headers = Object.keys(rows[0] ?? {})
  const data: SheetData = [
    headers.map(value => ({ value, fontWeight: "bold" })),
    ...rows.map(row => headers.map(header => (row[header] === "" ? null : { value: row[header] }))),
  ]
  await write(data, {
    columns: headers.map(header => ({ width: header === "Nom" || header === "Description" ? 50 : 18 })), stickyRowsCount: 1,
  }).toFile(name)
}
