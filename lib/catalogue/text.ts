/**
 * Le catalogue a été importé depuis des désignations d’une seule ligne : « nom, caractéristique,
 * caractéristique… Référence fournisseur: XXX ». Le nom a été coupé à la première virgule, y compris
 * dans « 15,6 pouces » ou « (2.8 GHz, 12 Mo) ». Ces fonctions rétablissent un titre et une liste lisibles
 * sans modifier la base, et retirent les mentions internes.
 */

const SUPPLIER_LINE = /[\s;,]*r[ée]f(?:[ée]rence|\.)?\s*fournisseur\s*:\s*([^\n]*)/giu

export function splitSupplierReference(description: string | null | undefined) {
  let reference: string | undefined
  const text = (description ?? "").replace(/\r/g, "")
    .replace(SUPPLIER_LINE, (_, value: string) => { reference ??= value.trim() || undefined; return "" })
    .trim()
  return { text, reference }
}

const tidy = (text: string) => text.replace(/\s+/g, " ").replace(/\s+([,;.])/g, "$1").trim()

type Cut = { index: number; slash: boolean }

/** Coupe aux virgules, points-virgules et retours à la ligne, hors parenthèses et hors décimales. */
export function splitDesignation(source: string): string[] {
  const text = source.replace(/[\u2010-\u2012]/g, "-")
  const balanced = isBalanced(text)
  const cuts: Cut[] = []
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (balanced && char === "(") depth++
    if (balanced && char === ")") depth--
    if (depth !== 0) continue
    const decimal = char === "," && /\d/.test(text[i - 1] ?? "") && /\d/.test(text[i + 1] ?? "")
    if (!decimal && /[,;\n]/.test(char)) cuts.push({ index: i, slash: false })
    else if (char === "/" && (/\s/.test(text[i - 1] ?? "") || /\s/.test(text[i + 1] ?? ""))) cuts.push({ index: i, slash: true })
  }
  // Certaines fiches Dell séparent tout par des barres obliques ; ailleurs, « 8C / 16T » reste entier.
  const slashes = cuts.filter(cut => cut.slash).length
  const useSlashes = slashes >= 3 && slashes >= cuts.length - slashes
  const parts: string[] = []
  let start = 0
  for (const cut of cuts) {
    if (cut.slash && !useSlashes) continue
    parts.push(text.slice(start, cut.index))
    start = cut.index + 1
  }
  parts.push(text.slice(start))
  return parts.map(clean).filter(part => part.length > 1)
}

function clean(part: string) {
  const text = tidy(part).replace(/^[-–•/*\s]+/, "").replace(/[\s\-–/*]+$/, "")
  return isBalanced(text) ? text : tidy(text.replace(/[()]/g, " "))
}

function isBalanced(text: string) {
  let depth = 0
  for (const char of text) {
    if (char === "(") depth++
    if (char === ")" && --depth < 0) return false
  }
  return depth === 0
}

/** Première parenthèse et celle qui la ferme, même si elle en contient d’autres. */
function firstGroup(text: string) {
  const start = text.indexOf("(")
  let depth = 0
  for (let i = start; start >= 0 && i < text.length; i++) {
    if (text[i] === "(") depth++
    if (text[i] === ")" && --depth === 0) {
      return { before: tidy(text.slice(0, start)), inside: tidy(text.slice(start + 1, i)), after: tidy(text.slice(i + 1)) }
    }
  }
  return null
}

/** Titre et caractéristiques affichés. Un nom saisi à la main dans l’administration est toujours respecté. */
export function describeProduct(name: string, description: string | null | undefined) {
  const { text, reference } = splitSupplierReference(description)
  const storedName = tidy(name)
  const sentences = /[.!?]\s+\p{Lu}/u.test(text)
  const imported = text !== "" && tidy(text).startsWith(storedName) && (reference !== undefined || !sentences)
  if (!imported) {
    const paragraphs = text.split(/\n{2,}/).map(tidy).filter(paragraph => paragraph && paragraph !== storedName)
    return { name: storedName, specs: [] as string[], paragraphs, reference }
  }

  const [first = storedName, ...specs] = splitDesignation(text)
  let title = first
  // Une longue parenthèse technique dans le nom devient une caractéristique.
  const group = firstGroup(title)
  if (group && group.inside.length >= 12 && group.before.length >= 8) {
    title = group.before
    specs.unshift(...[group.inside, group.after].map(clean).filter(part => part.length > 1))
  }
  if (title.length > 110) {
    const cut = title.lastIndexOf(" ", 105)
    specs.unshift(tidy(title.slice(cut)))
    title = title.slice(0, cut)
  }
  // Un titre comme « HP 15 » ne dit rien : on garde alors la première caractéristique avec lui.
  if (title.length < 10 && specs.length) title = tidy(title + ", " + specs.shift())
  return { name: title, specs: dedupe(specs), paragraphs: [] as string[], reference }
}

const dedupe = (list: string[]) => [...new Map(list.map(item => [item.toLowerCase(), item])).values()]

const HIGHLIGHTS: [RegExp, (match: RegExpExecArray) => string][] = [
  [/\b(?:Core\W{0,4}\s*)?(i[3579]-\d{4,5}\w{0,3})\b/i, m => "Core " + m[1].replace(/^I/, "i")],
  [/\bUltra\s*(\d)\s*(?:Processor\s*)?-?(\d{3}\w{0,2})\b/i, m => `Core Ultra ${m[1]} ${m[2].toUpperCase()}`],
  [/\bRyzen\W{0,4}\s*(?:AI\s*)?(\d)\s*(?:PRO\s*)?(\d{3,4}\w{0,2})\b/i, m => `Ryzen ${m[1]} ${m[2].toUpperCase()}`],
  [/\b(\d{1,3})\s?(?:Go|GB|G)\b(?=[^,;/]{0,24}\b(?:LP)?DDR\d|\s*(?:de\s+)?(?:RAM|m[ée]moire))/i, m => m[1] + " Go de RAM"],
  [/\b(\d{3,4})\s?(?:Go|GB)\b(?=[^,;/]{0,14}\b(?:SSD|NVMe|M\.2|PCIe))/i, m => m[1] + " Go SSD"],
  [/\b([1248])\s?(?:To|TB)\b(?=[^,;/]{0,14}\b(?:SSD|NVMe|M\.2|PCIe))/i, m => m[1] + " To SSD"],
  [/\b(1[0-8](?:[.,]\d{1,2})?)\s?(?:''|"|”|″|pouces|inch)/i, m => m[1].replace(".", ",").replace(/,0$/, "") + " pouces"],
]

/** Processeur, mémoire, disque et écran repérés dans la désignation. Rien n’est affiché s’ils n’y figurent pas. */
export function highlights(name: string, description: string | null | undefined): string[] {
  const text = (name + ", " + splitSupplierReference(description).text).replace(/[\u2010-\u2012]/g, "-")
  return HIGHLIGHTS.flatMap(([pattern, format]) => {
    const match = pattern.exec(text)
    return match ? [format(match)] : []
  }).slice(0, 4)
}

/** Forme comparable pour la recherche : sans accents, casse ni ponctuation. */
export function searchable(...values: (string | null | undefined)[]) {
  return values.filter(Boolean).join(" ").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z0-9.,+-]+/g, " ").trim()
}
