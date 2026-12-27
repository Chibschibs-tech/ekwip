import { plain, RESOLUTION_HINTS, splitValues } from "./specs"

export type Fact = { id: string; name: string; value: string; detail?: string }

const JOBS = /^(?:impression|imprimer|copie|copier|num[ée]risation|num[ée]riser|scan(?:ner)?|fax|t[ée]l[ée]copie)$/i

/**
 * Fiche technique : les caractéristiques comparables d’abord, puis le reste de la désignation sans le répéter.
 * « 16 Go DDR5-5600 (2 x 8 Go) » complète la ligne « Mémoire RAM : 16 Go » au lieu d’en former une seconde.
 */
export function technicalSheet(attributes: { id: string; name: string; value: string }[], lines: string[], model?: string): { facts: Fact[]; others: string[] } {
  const values = new Map(attributes.map(item => [item.id, item.value]))
  const facts: Fact[] = attributes.map(item => ({
    ...item, detail: item.id === "attr-resolution" ? RESOLUTION_HINTS[item.value] : undefined,
    // « Intel Core i5-1335U » plutôt que la seule famille, utile aux filtres.
    value: item.id === "attr-processor" && model ? (/^(?:Intel|AMD) /.exec(item.value)?.[0] ?? "") + model.replace(/^(?:Intel|AMD) /, "") : item.value,
  })).sort((a, b) => Number(b.id === "attr-product-type") - Number(a.id === "attr-product-type"))
  const known = Object.keys(SAID).filter(id => values.has(id))
  const functions = facts.find(item => item.id === "attr-print-functions")
  const said = new Set(attributes.flatMap(item => splitValues(item.value)).map(value => plain(value).toLowerCase()))
  const others: string[] = []
  for (const line of lines.flatMap(line => parts(line, subjects(line, known)))) {
    // « 144 Hz » ou « Garantie 1 an » : la fiche le dit déjà.
    if (known.some(id => remainder(line, id, values) === "") || said.has(plain(line).toLowerCase())) continue
    if (functions && JOBS.test(plain(line))) { functions.detail = [functions.detail, line.toLowerCase()].filter(Boolean).join(", "); continue }
    const [id, ...more] = subjects(line, known)
    // « Lecteur DVD, NVIDIA RTX A1000 » : la carte graphique n’est qu’une partie de la ligne.
    const aside = id === "attr-warranty" || (id === "attr-gpu" && !/^(?:carte graphique|nvidia|geforce|[rg]tx|intel|amd|qualcomm|uhd|iris)\b/i.test(plain(line)))
    const fact = more.length || aside ? undefined : facts.find(item => item.id === id)
    const rest = fact ? remainder(line, id, values) : ""
    if (fact && !fact.detail && rest.length <= (id === "attr-processor" ? 170 : 90)) fact.detail = rest
    // « up to 4.5 GHz », « 8 cores », « 8 Threads » : trois lignes pour un même processeur.
    else if (fact?.detail && id === "attr-processor" && fact.detail.length + rest.length <= 170) fact.detail += ", " + rest
    else others.push(line)
  }
  return { facts, others }
}

/** Sépare les sujets réunis par des barres obliques (« 16GB DDR5/ 512GB SSD »), hors parenthèses et sans couper « 5600 MT/s ». */
function parts(line: string, found: string[]) {
  // « 10C / 16T, P-core 2.4 / 4.9GHz » décrit un seul processeur.
  if (!line.includes("/") || found.every(id => id === "attr-processor")) return [line]
  let depth = 0
  const visible = [...line].map(char => { if (char === ")") depth--; const shown = depth === 0; if (char === "(") depth++; return shown ? char : "_" }).join("")
  if (depth !== 0) return [line]
  const cut = found.length > 1 ? /(?<!\b(?:MT|cd|Go|\w))\/(?!\w\b)/g : /(?<=\s)\/|\/(?=\s)|(?<=[a-z™®])\/(?=[A-Z][a-zé]{3})/g
  const cuts = [-1, ...[...visible.matchAll(cut)].map(match => match.index), line.length]
  return cuts.slice(1).map((end, index) => line.slice(cuts[index] + 1, end).trim()).filter(Boolean)
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const size = (value: string) => {
  const [, disks, count, unit] = /(?:(\d) x )?(\d+) (Go|To)/.exec(value) ?? []
  return count ? `${disks ? disks + " ?[x*] ?" : ""}${count} ?(?:${unit === "To" ? "To|TB" : "Go|GB|G"})?` : null
}

const DISK = /\bdisque dur\b|SSD\b|\bHDD\b/gi
/** Une capacité s’ôte une seule fois : « 8 Go DDR5 (1 x 8 Go) » garde sa parenthèse. */
const amountOf = (value = "") => { const amount = size(value); return amount && !value.includes("·") ? new RegExp(`\\b${amount}(?=SSD|\\b)(?: ?(?:de )?RAM\\b)?`, "i") : /$^/ }

/** Pour chaque sujet, ce que la fiche dit déjà et qu’il faut ôter de la ligne. */
const SAID: Record<string, (values: Map<string, string>) => RegExp[] | RegExp> = {
  "attr-processor": () => /^(?:processeur )?(?:intel |amd )?(?:core )*(?:ultra ?)?(?:i[3579]|[3579]|ryzen (?:ai )?[3579]|celeron|xeon)?(?: processor)?[ -]*[a-z]?\d{3,5}[a-z]{0,3}\d?\b(?: processor)?/i,
  "attr-ram": values => [/^(?:RAM|m[ée]moire(?: vive)?)\b ?:?/i, amountOf(values.get("attr-ram"))],
  "attr-storage": values => [amountOf(values.get("attr-storage")), DISK],
  "attr-gpu": values => values.get("attr-gpu") === "Intégrée" ? /\b(?:carte )?graphique\b ?:?|\bint[ée]gr[ée]e?\b/gi
    : new RegExp(`(?:\\bcarte graphique ?:? ?)?(?:\\bnvidia )?(?:geforce )?(?:RTX )?${escape((values.get("attr-gpu") ?? "").replace("NVIDIA ", "")).replaceAll(" ", " ?")}\\b(?: laptop)?(?: GPU\\b)?`, "gi"),
  "attr-os": () => /\b(?:windows|win) ?1[01] ?(?:pro(?:fessionnel)?\b|homm?e\b|famil\w+)?|\bubunt[ou]\b|\bfree ?dos\b|\bunilingue\b/gi,
  "attr-warranty": () => /^\d ?yr$|\bga?rantie *:? *\d{1,2} *(?:ans?|mois|M)\b/gi,
  "attr-screen": values => {
    const inches = (values.get("attr-screen") ?? "").replace(" pouces", "").replace(",", "[.,]") + (/,/.test(values.get("attr-screen") ?? "") ? "" : "(?:[.,]0)?")
    const rate = (values.get("attr-refresh") ?? "").replace(" Hz", ""), panel = values.get("attr-panel"), pixels = RESOLUTION_HINTS[values.get("attr-resolution") ?? ""]
    return new RegExp([`(?:\\b[ée]cran )?(?<![\\d.,])\\(?${inches} ?(?:"|pouces\\)?|inch\\b)`, `(?:\\b[ée]cran )?(?<![\\d.,])${inches}(?= (?:tactile )?F?HD\\b)`, "(?:^|\\b)[ée]cran\\b",
      pixels && `\\(?${pixels.replace(" × ", " ?x ?").replace(/\b(\d)(\d{3})\b/g, "$1 ?$2")}(?: ?pixels|px)?\\)?`, pixels && "\\b(?:F?HD|full HD|1080p|WUXGA|WQXGA|FHD)(?:\\+|\\b)", panel && `\\b${panel}\\b(?: panel)?`, rate && `\\b(?:à )?${rate} ?Hz\\b`]
      .filter(Boolean).join("|"), "gi")
  },
}
/** Ce qui rattache une ligne à un sujet, même quand la valeur y est écrite autrement (« 2x 16 Go DDR5 »). */
const ABOUT: Record<string, RegExp> = {
  "attr-processor": /^(?:processeur )?(?:intel |amd )?(?:core\b|ultra ?[579]|i[3579]\b|ryzen\b|celeron\b|xeon\b)|^(?!.*(?:wi-?fi|802\.11|DDR)).*(?:\bGHz\b|\b(?:cores?|coeurs|cœurs|threads)\b)/i,
  "attr-ram": /\b(?:LP)?DDR[345]|\bRAM\b/i, "attr-storage": /SSD\b|\bNVMe\b|\bHDD\b|\bdisque dur\b/i,
  "attr-gpu": /\bgeforce\b|\b[RG]TX\b|\bcarte graphique\b|^(?:intel )?(?:UHD|iris|arc)\b|\bintel (?:UHD|iris|arc|graphics)\b|\bradeon\b/i,
  "attr-os": /\b(?:windows|win) ?1[01]\b|\bubunt[ou]\b|\bfree ?dos\b/i, "attr-warranty": /\bga?rantie\b/i,
  "attr-screen": /\b[ée]cran\b|\d ?(?:"|pouces)|\b\d{4} ?x ?\d{3,4}\b/i,
}

const subjects = (line: string, known: string[]) => { const text = plain(line); return known.filter(id => ABOUT[id].test(text)) }

function remainder(line: string, id: string, values: Map<string, string>) {
  const rest = [SAID[id](values)].flat().reduce((text, said) => text.replace(said, " "), plain(line))
    .replace(/\(\s*\)/g, " ").replace(/\s+/g, " ").replace(/ ([,;)])/g, "$1").replace(/^[\s.,;:/|+-]+|[\s.,;:/|+-]+$/g, "")
  // Un mot de liaison seul n’apprend rien.
  return /^(?:de|64 ?bits?|64|LTS)?$/i.test(rest) ? "" : unwrap(rest).replace(/(\p{L})'(?=\p{L})/gu, "$1’")
}

/** « (12 Mo, 10 cœurs) » sans ses parenthèses, si la première se ferme bien à la fin. */
function unwrap(text: string) {
  let depth = 0
  for (const [index, char] of [...text].entries()) {
    if (char === "(") depth++
    if (char === ")") depth--
    if (depth === 0) return index === text.length - 1 && text.startsWith("(") ? text.slice(1, -1).trim() : text
  }
  return text
}
