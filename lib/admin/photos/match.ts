/**
 * Range les photos par produit d’après la référence écrite dans le nom du fichier, ou à défaut dans celui de son dossier.
 * Sert dans le navigateur : les fichiers ne sont envoyés qu’une fois rangés et validés.
 */
export type Matchable = { id: string; brand: string | null; codes: string[] }
/** sure : référence complète. Sinon, début de référence propre à un seul article : à confirmer. */
export type Match = { ids: string[]; code: string; sure: boolean }

const normal = (text: string) => text.toUpperCase().normalize("NFD").replace(/[^A-Z0-9]/g, "")
const words = (text: string) => text.toUpperCase().normalize("NFD").match(/[A-Z0-9]+/g) ?? []
/** Trop courte ou faite de cinq chiffres au plus : elle peut se trouver par hasard dans un nom de fichier. */
const weak = (code: string) => code.length < 5 || /^\d{1,5}$/.test(code)
const MIN_PREFIX = 6
const LONGEST = 6 // une référence tient en six morceaux au plus : 66AA-GAC6-WW en a trois

export type Index = { exact: Map<string, Matchable[]>; codes: { code: string; id: string }[] }

export function indexCodes(products: Matchable[]): Index {
  const exact = new Map<string, Matchable[]>()
  const codes: Index["codes"] = []
  for (const product of products) {
    for (const code of new Set(product.codes.map(normal))) {
      if (code.length < 2) continue
      const known = exact.get(code)
      if (known) known.push(product)
      else exact.set(code, [product])
      codes.push({ code, id: product.id })
      // Samsung nomme ses fichiers sans « SM- ».
      if (/^SM[A-Z]\d{3}/.test(code)) codes.push({ code: code.slice(2), id: product.id })
    }
  }
  return { exact, codes }
}

function search(text: string, { exact, codes }: Index): Match | null {
  const parts = words(text)
  const runs = parts.flatMap((_, start) => Array.from({ length: Math.min(LONGEST, parts.length - start) }, (_, size) => ({ start, value: parts.slice(start, start + size + 1).join("") })))
    .sort((a, b) => b.value.length - a.value.length)
  const whole = normal(text)
  for (const { start, value } of runs) {
    const found = exact.get(value)
    if (!found) continue
    const products = weak(value) ? found.filter(item => start === 0 || (item.brand && whole.includes(normal(item.brand)))) : found
    if (products.length) return { ids: products.map(item => item.id), code: value, sure: true }
  }
  for (const { value } of runs) {
    if (value.length < MIN_PREFIX || !/\d/.test(value) || !/[A-Z]/.test(value)) continue
    const near = codes.filter(item => item.code.startsWith(value))
    // Le même début pour des articles différents ne permet pas de choisir.
    if (new Set(near.map(item => item.code)).size === 1) return { ids: [...new Set(near.map(item => item.id))], code: value, sure: false }
  }
  return null
}

export function matchPhoto(path: string, index: Index): Match | null {
  const [name = "", ...folders] = path.split("/").filter(Boolean).reverse()
  const own = search(name.replace(/\.[a-z0-9]{2,5}$/i, ""), index)
  if (own?.sure) return own
  for (const folder of folders) {
    const found = search(folder, index)
    if (found?.sure) return found
  }
  return own ?? folders.map(folder => search(folder, index)).find(Boolean) ?? null
}

/** « face 2 » avant « face 10 ». */
export const byName = (a: string, b: string) => a.localeCompare(b, "fr", { numeric: true, sensitivity: "base" })
