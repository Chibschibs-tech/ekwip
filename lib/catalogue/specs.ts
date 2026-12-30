/**
 * Caractéristiques comparables d’un produit (mémoire, stockage, taille d’écran…), lues dans sa désignation.
 * Une valeur enregistrée dans products.attributes remplace toujours celle qui est lue ici.
 * Une valeur fausse coûte plus cher qu’une valeur absente : au moindre doute ou à la moindre contradiction
 * dans la désignation, rien n’est renvoyé.
 * Ce fichier sert aussi au formulaire de l’administration : il ne lit ni la base ni l’environnement.
 */
import { processorModel, splitSupplierReference } from "./text"

/** Identifiant dans la table attributes, nom affiché et nom dans l’adresse (?ram=16-go). */
export const ATTRIBUTES = [
  { id: "attr-product-type", name: "Type de produit", param: "type" },
  { id: "attr-usage", name: "Usage", param: "usage" },
  { id: "attr-form", name: "Format", param: "format" },
  { id: "attr-processor", name: "Processeur", param: "processeur" },
  { id: "attr-ram", name: "Mémoire RAM", param: "ram" },
  { id: "attr-storage", name: "Stockage", param: "stockage" },
  { id: "attr-capacity", name: "Capacité", param: "capacite" },
  { id: "attr-screen", name: "Taille d’écran", param: "ecran" },
  { id: "attr-gpu", name: "Carte graphique", param: "carte-graphique" },
  { id: "attr-os", name: "Système", param: "systeme" },
  { id: "attr-resolution", name: "Définition", param: "definition" },
  { id: "attr-panel", name: "Type de dalle", param: "dalle" },
  { id: "attr-refresh", name: "Fréquence", param: "frequence" },
  { id: "attr-print-tech", name: "Technologie", param: "technologie" },
  { id: "attr-print-color", name: "Couleur", param: "impression" },
  { id: "attr-print-functions", name: "Fonctions", param: "fonctions" },
  { id: "attr-print-format", name: "Format papier", param: "papier" },
  { id: "attr-ports", name: "Nombre de ports", param: "ports" },
  { id: "attr-poe", name: "PoE", param: "poe" },
  { id: "attr-wifi", name: "Norme Wi-Fi", param: "wifi" },
  { id: "attr-power", name: "Puissance", param: "puissance" },
  { id: "attr-seats", name: "Nombre de postes", param: "postes" },
  { id: "attr-connect", name: "Connexion", param: "connexion" },
  { id: "attr-color", name: "Couleur du produit", param: "couleur" },
  { id: "attr-warranty", name: "Garantie", param: "garantie" },
] as const
export type AttributeId = (typeof ATTRIBUTES)[number]["id"]
export type Specs = Partial<Record<AttributeId, string>>

/** Caractéristiques proposées dans chaque catégorie, dans l’ordre des questions d’un acheteur. */
export const PLANS: Record<string, AttributeId[]> = {
  "cat-laptops": ["attr-usage", "attr-processor", "attr-ram", "attr-storage", "attr-screen", "attr-gpu", "attr-os", "attr-warranty", "attr-resolution", "attr-panel", "attr-refresh", "attr-product-type"],
  "cat-desktops": ["attr-product-type", "attr-form", "attr-usage", "attr-processor", "attr-ram", "attr-storage", "attr-screen", "attr-gpu", "attr-os", "attr-warranty", "attr-resolution", "attr-panel", "attr-refresh"],
  "cat-monitors": ["attr-product-type", "attr-screen", "attr-resolution", "attr-refresh", "attr-panel", "attr-warranty"],
  "cat-printers": ["attr-product-type", "attr-print-tech", "attr-print-functions", "attr-print-color", "attr-print-format", "attr-connect", "attr-color", "attr-resolution"],
  "cat-networking": ["attr-product-type", "attr-ports", "attr-poe", "attr-wifi"],
  "cat-ups": ["attr-product-type", "attr-power"],
  "cat-storage": ["attr-product-type", "attr-capacity"],
  "cat-software": ["attr-product-type", "attr-seats"],
  "cat-servers": ["attr-form", "attr-processor", "attr-ram", "attr-storage", "attr-warranty"],
  "cat-accessories": ["attr-product-type", "attr-connect", "attr-screen", "attr-color"],
  "cat-multimedia": ["attr-product-type", "attr-ram", "attr-capacity", "attr-screen", "attr-connect", "attr-resolution", "attr-color"],
}
const PHONES: AttributeId[] = ["attr-product-type", "attr-ram", "attr-capacity", "attr-screen", "attr-connect", "attr-color"]
for (const id of ["cat-smartphones", "cat-iphones"]) PLANS[id] = PHONES
PLANS["cat-accessories-it"] = PLANS["cat-accessories"]
// Catégories du classement proposé (data/classement.json) : elles gardent les filtres de leur catégorie d’origine.
export const HEIRS: Record<string, string[]> = {
  "cat-accessories": ["cat-input", "cat-audio-video", "cat-bags", "cat-docks"],
  "cat-printers": ["cat-consumables", "cat-scanners", "cat-projection"],
  "cat-storage": ["cat-components"], "cat-multimedia": ["cat-tablets"],
}
for (const [origin, ids] of Object.entries(HEIRS)) for (const id of ids) PLANS[id] = PLANS[origin]

/** Libellés plus parlants dans certaines catégories. */
const LABELS: Record<string, Partial<Record<AttributeId, string>>> = {
  "cat-printers": { "attr-print-color": "Impression", "attr-color": "Couleur de l’encre", "attr-resolution": "Définition du projecteur" },
  "cat-accessories": { "attr-screen": "Taille d’ordinateur", "attr-color": "Couleur" },
  "cat-multimedia": { "attr-color": "Couleur" },
}
LABELS["cat-accessories-it"] = LABELS["cat-accessories"]
for (const [origin, ids] of Object.entries(HEIRS)) for (const id of ids) if (LABELS[origin]) LABELS[id] = LABELS[origin]
export const labelFor = (id: string, category: string | null, name: string) => LABELS[category ?? ""]?.[id as AttributeId] ?? name

/** Plusieurs valeurs dans un même champ : « Wi-Fi · Ethernet · USB ». */
export const SEPARATOR = " · "
export const splitValues = (value: string) => value.split("·").map(part => part.trim()).filter(Boolean)

// ---- Mise à plat du texte ---------------------------------------------------

/** Marques déposées, apostrophes, guillemets, tirets et exposants ramenés à une seule écriture. */
export const plain = (text: string) => text.replace(/[®™©]|\((?:R|TM)\)/gi, " ").normalize("NFKC")
  .replace(/[\u2010-\u2015\u2212]/g, "-").replace(/[’‘´`]/g, "'").replace(/′′|''|[“”″]/g, '"').replace(/×/g, "x")
  .replace(/\s+/g, " ").trim()

const only = <T,>(values: T[]): T | undefined => (new Set(values).size === 1 ? values[0] : undefined)
const all = (text: string, pattern: RegExp) => [...text.matchAll(pattern)]
const number = (text: string) => Number(text.replace(",", "."))
const joined = (values: (string | false | undefined)[]) => values.filter(Boolean).join(SEPARATOR) || undefined

// ---- Type de produit --------------------------------------------------------

const CPU = /\bcore\b[^,;]{0,12}\b(?:ul?tra|i?[3579])\b|\bul?tra ?[579][ -]+\d{3}|\bi[3579] ?-? ?\d{4,5}|\bi3-n3\d\d|\bryzen\b|\bceleron\b|\bxeon\b|\bsnapdragon\b|\bpentium\b/i
const COMPUTERS: Record<string, string> = { "cat-laptops": "Ordinateur portable", "cat-desktops": "Ordinateur de bureau", "cat-servers": "Serveur" }

/** Dans l’ordre : le premier motif reconnu l’emporte, du plus précis au plus général. */
const TYPES: [string, RegExp][] = [
  ["Support", /\bsupport (?:mural|plafond|pliable)/],
  ["Accessoire", /\bcoussinets\b|\bmodule wifi\b/],
  ["Écran de projection", /\beyeplay\b.*\bscreen\b/],
  ["Pointeur laser", /\bpointeur laser\b|\blaser pointer\b/],
  ["Vidéoprojecteur", /\b3lcd\b|\d ?lumens?\b/],
  ["Papier", /^\S+ papier\b/],
  ["Bouteille d’encre", /\bbouteille\b|\bink bottle\b|\bgi-\d+/],
  ["Scanner", /^\S+ (?:scanner|perfection|workforce +ds-)/],
  ["Télécopieur", /^\S+ fax\b/],
  ["Imprimante de tickets", /\btm-[a-z]\d/],
  ["Traceur", /\bdesignjet\b/],
  ["Imprimante", /\bimprimante\b|\bcopieur\b|laserjet|\bi-sensys\b|\bpixma\b|\bdeskjet\b|\bofficejet\b|\becotank\b|^hp laser\b/],
  ["Toner", /\btoner\b/],
  ["Cartouche", /\bcartouche\b/],
  ["Antivirus", /\bkaspersky\b|\bantivirus\b/],
  ["Système d’exploitation", /^windows (?:pro|svr|server)\b/],
  ["Suite bureautique", /\boffice\b/],
  ["Module SFP", /\btransceiver\b/],
  ["Répéteur Wi-Fi", /\brange extender\b/],
  ["Adaptateur Wi-Fi", /\bmini usb\b|\busb wi-?fi\b/],
  ["CPL", /\bcpl\b/],
  ["Point d’accès Wi-Fi", /\bpoint d'acc[eè]s\b|\baccess point\b|\bap\d{2,3}(?!\d)/],
  ["Système Wi-Fi maillé", /\bwhole home mesh\b/],
  ["Routeur", /\brout(?:eu|e)r\b|\badsl2?\b|\d\*ge wan\b/],
  ["Switch", /\bswi?t?ch\b|\bcatalyst\b|^huawei s\d{3}/],
  ["Carte réseau", /\bcarte gigabit\b/],
  ["Multiprise", /\bprotection strip\b/],
  ["Régulateur de tension", /\bvoltage regulator\b/],
  ["Onduleur", /\bonduleur\b/],
  ["Clé USB", /\bflash drive\b|\bcl[eé] usb\b/],
  ["Mémoire RAM", /\bddr\d\b.*\bu?-?dimm\b/],
  ["SSD externe", /\bexterne ssd\b/],
  ["Disque dur externe", /\bdisque dur externe\b/],
  ["Disque dur interne", /\bdisque dur interne\b/],
  ["SSD interne", /\bssd\b|\bnvme\b/],
  ["Smartphone", /\bsmartphones?\b|\biphone\b/],
  ["Tablette", /\btab [as]\d|\btablettes?\b|\bipad\b/],
  ["Téléviseur", /\btv\b/],
  ["Écran", /\bmonitor\b|\bmoniteur\b|\bthink ?vision\b|\bflat\b|\b\d{2,3} ?hz\b/],
  ["Carte graphique", /\b[rg]tx ?\d{4}/],
  ["Visioconférence", /\bconferencecam\b|\brally\b/],
  ["Webcam", /\bwebcam\b/],
  ["Clavier et souris", /\b(?:clavier|keyboard)\b.*\b(?:souris|mouse)\b|\b(?:souris|mouse)\b.*\b(?:clavier|keyboard)\b|\bmk\d{3}\b/],
  ["Clavier", /\bclavier\b|\bkeyboard\b/],
  ["Souris", /\bsouris\b|\bmouse\b|\b\d{4} dpi\b/],
  ["Casque", /\bcasque\b|\bheadset\b/],
  ["Écouteurs", /[eé]couteurs\b/],
  ["Haut-parleur", /\bhaut-parleurs?\b|\bspeakers?\b/],
  ["Sac et sacoche", /\bback ?pack\b|\bsac à dos\b|\bsacoche\b|\bbriefcase\b|\btopload(?:er)?\b|\blaptop bag\b|^port design\b/],
  ["Station d’accueil", /\bstation d'accueil\b|\bdock\b|\bmultiport\b/],
  ["Adaptateur", /\badap(?:ter|tateur)?\b|\bconvertisseur\b/],
]

function productType(text: string, category: string | null) {
  const computer = COMPUTERS[category ?? ""]
  if (computer && CPU.test(text)) return computer
  const lower = text.toLowerCase()
  return TYPES.find(([, pattern]) => pattern.test(lower))?.[0]
}

// ---- Ordinateurs ------------------------------------------------------------

function processor(text: string) {
  const found = [
    ...all(text, /\bul?tra ?-?([579])\b(?:[ -]+| processor )(?=\d{3})/gi).map(m => "Intel Core Ultra " + m[1]),
    ...all(text, /\bcore ([3579])[ -]+\d{3}[a-z]{1,2}\b/gi).map(m => "Intel Core " + m[1]),
    ...all(text, /\b(i[3579])(?: processor)?[ -]*(?:\d{4,5}|n3\d\d)/gi).map(m => "Intel Core " + m[1].toLowerCase()),
    ...all(text, /\bryzen (ai )?(?:max\+? )?([3579])\b/gi).map(m => `AMD Ryzen ${m[1] ? "AI " : ""}${m[2]}`),
    ...all(text, /\bsnapdragon (x)( elite| plus)?/gi).map(m => "Snapdragon X" + (m[2] ? m[2][0] + m[2][1].toUpperCase() + m[2].slice(2).toLowerCase() : "")),
    ...all(text, /\bapple (m\d)( pro| max| ultra)?\b/gi).map(m => "Apple " + m[1].toUpperCase() + (m[2] ? " " + m[2][1].toUpperCase() + m[2].slice(2).toLowerCase() : "")),
    ...all(text, /\b(celeron|pentium|xeon)\b/gi).map(m => "Intel " + m[1][0].toUpperCase() + m[1].slice(1).toLowerCase()),
    ...all(text, /\bintel (?:processor )?n\d{2,3}\b/gi).map(() => "Intel N-series"),
  ]
  // 120U et 150U n’existent qu’en « Core 5 » et « Core 7 » : « Ultra 5-120U » se contredit.
  if (/\bultra ?[579][ -]+(?:120|150)u\b/i.test(text)) return undefined
  return only(found)
}

const RAM_SIZES = new Set([2, 4, 6, 8, 12, 16, 18, 24, 32, 36, 48, 64, 96, 128, 192, 256, 512])
const MODULES = String.raw`(?<!\w)\(?(\d) ?[x*] ?(\d{1,3})(?: ?(?:Go|GB)\b\)?|\))`

/** Mémoire vive installée. Écarte la mémoire graphique (GDDR), le cache, le stockage et le maximum possible. */
function ram(text: string) {
  const found: number[] = []
  const unit = /(?:\b(\d) ?[x*] ?|\b)(\d{1,3}) ?(?:Go|GB|G)?\b/gi
  for (const match of all(text, unit)) {
    const before = text.slice(Math.max(0, match.index - 28), match.index)
    const after = text.slice(match.index + match[0].length)
    const hasUnit = /[a-z]$/i.test(match[0])
    if (/(?:jusqu'à|up to|max\.?|maximum) ?$/i.test(before) || /\d[.,]$/.test(before)) continue
    const named = /(?:\bRAM|\bm[ée]moire(?: vive)?) ?:? ?$/i.test(before) && hasUnit
    const type = new RegExp(String.raw`^(?:[ ,]*(?:${MODULES}|RAM|de|SDRAM|soud[ée]s?|C?SO-?U?DIMM|[UR]DIMM|on board))*[ ,-]*(?:LP)?DDR[345]`, "i")
    const memory = type.test(after) || (hasUnit && /^ (?:de )?RAM\b|^ \d ?\d{3}MT\/s ECC/i.test(after)) || (hasUnit && /^ \d{4}MT\/s/i.test(after))
    if (!named && !memory) continue
    const size = Number(match[1] ?? 1) * Number(match[2])
    // Sans unité (« 16 DDR5 »), seule la composition des barrettes confirme la valeur.
    const modules = new RegExp(String.raw`^[^,;(]{0,28}${MODULES}`, "i").exec(after)
    const total = modules ? Number(modules[1]) * Number(modules[2]) : null
    if (!hasUnit && total !== size) continue
    // « 16 Go (1 x 8 Go) » se contredit.
    if (total !== null && !match[1] && total !== size) return undefined
    found.push(size)
  }
  if (!found.length) {
    // « …, 16GB, 512GB SSD » : la mémoire précède le disque, sans autre mention.
    const bare = /, ?(\d{1,3}) ?(?:Go|GB), ?(?:SSD|\d{3,4} ?(?:Go|GB)|\d ?(?:To|TB))/i.exec(text)
    if (bare) found.push(Number(bare[1]))
  }
  const size = only(found)
  return size && RAM_SIZES.has(size) ? size + " Go" : undefined
}

const DISK_SIZES = new Set([120, 128, 240, 250, 256, 480, 500, 512, 960])
const FLASH = String.raw`SSD|SDD|NVMe|M[.,]2|MM\.2|PCIe?`
const DISK = /(?:hard drive|HDD|SATA|rpm)/i

/** Disques installés : « 512 Go SSD », « 2 x 1 To SSD », ou « 512 Go SSD · 1 To HDD ». */
function storage(text: string) {
  const found: string[] = []
  const pattern = new RegExp(String.raw`(?:\b(\d) ?[x*] ?|\b)(\d{1,4}) ?(Go|GB|To|TB)?(?=SSD|\b)`, "gi")
  for (const match of all(text, pattern)) {
    const before = text.slice(Math.max(0, match.index - 40), match.index)
    const after = text.slice(match.index + match[0].length)
    const size = Number(match[2])
    const unit = match[3] ? (/^t/i.test(match[3]) ? "To" : "Go") : "Go"
    if (unit === "To" ? size < 1 || size > 24 : !DISK_SIZES.has(size)) continue
    if (/(?:jusqu'à|up to|max\.?) ?$/i.test(before) || /\d[.,]$/.test(before)) continue
    const hard = /^[^,;]{0,14}(?:hard drive|HDD|7\.2K|7200|5400)/i.test(after)
    const flash = new RegExp(String.raw`^ ?(?:${FLASH})`, "i").test(after)
      // « NVMe 512 Go » : le type vient avant, sans autre capacité entre les deux.
      || (match[3] && new RegExp(String.raw`(?:${FLASH})\b[^,;(]{0,26}$`, "i").test(before) && !/\d ?(?:Go|GB|To|TB)\b/i.test(before.replace(/^.*,/, "")))
    if (!match[3] && !/^ ?SSD/i.test(after)) continue
    if (!hard && !flash) continue
    if (hard && !DISK.test(after.slice(0, 60))) continue
    const value = `${size} ${unit} ${hard ? "HDD" : "SSD"}`
    found.push(Number(match[1] ?? 1) > 1 ? `${match[1]} x ${value}` : value)
  }
  const distinct = [...new Set(found)]
  // Deux disques différents sont possibles ; trois capacités signalent une lecture douteuse.
  return distinct.length > 0 && distinct.length < 3 ? distinct.join(SEPARATOR) : undefined
}

function graphics(text: string) {
  const cards = all(text, /\b(RTX PRO|RTX|GTX|MX|T)(?: RTX)? ?-?(A)?(\d{3,4})( ?Ti\b| Super\b)?( ADA\b)?/g)
    .filter(m => (m[1] !== "T" && m[1] !== "MX") || /nvidia|geforce/i.test(text.slice(Math.max(0, m.index - 20), m.index)))
    // La RTX 4050 Ti n’existe pas : la désignation se trompe, mais on ne sait pas où.
    .map(m => (m[3] === "4050" && m[4] ? "?" : `NVIDIA ${m[1]}${/^MX$|^T$/.test(m[1]) ? "" : " "}${m[2] ?? ""}${m[3]}${m[4] ? " " + m[4].trim() : ""}${m[5] && !m[2] ? " Ada" : ""}`))
  if (cards.length) { const card = only(cards); return card === "?" ? undefined : card }
  if (/nvidia|geforce|radeon (?:rx|pro)/i.test(text)) return undefined
  return /\b(?:UHD|HD) ?(?:Intel ?)?(?:Graphics?|\d{3})?\b.{0,3}|\bIris\b|\bArc\b|\bAdreno\b|\bRadeon\b.{0,12}int[ée]gr|\bIntel (?:Integrated )?Graphics\b|graphique Intel int[ée]gr/i.test(graphicsZone(text)) ? "Intégrée" : undefined
}
/** « HD » et « UHD » désignent aussi des écrans et des webcams : seule une mention Intel ou AMD compte. */
const graphicsZone = (text: string) => all(text, /\b(?:Intel|AMD|Qualcomm|graphi\w+)\b[^,;/]{0,40}/gi).map(m => m[0]).join(" ; ")

function system(text: string) {
  const found = all(text, /\b(?:windows|win) ?(1[01]) ?(pro(?:fessionnel)?\b|homm?e\b|famil\w+)?|\bW(11)(H|P)\b|\bubunt[ou]\b|\bfree ?dos\b/gi).map(m => {
    if (/^u/i.test(m[0])) return "Ubuntu"
    if (/^f/i.test(m[0])) return "Sans système (FreeDOS)"
    const edition = (m[2] ?? m[4] ?? "").toLowerCase()
    return `Windows ${m[1] ?? m[3]}` + (!edition ? "" : edition.startsWith("p") ? " Pro" : " Famille")
  })
  return only(found)
}

/** « Garantie 3 ans », « 24 mois », « 3 Ans de Garantie », « 3Y ProSupport », « 1yr ». Jamais une licence logicielle. */
function warranty(text: string) {
  const found = [
    ...all(text, /ga?rantie *:? *(\d{1,2}) *(ans?|mois|M)\b/gi).map(m => [Number(m[1]), m[2]] as const),
    ...all(text, /\b(\d) ans de garantie/gi).map(m => [Number(m[1]), "ans"] as const),
    ...all(text, /\b(\d) ?(?:Y|Yr) (?:ProSupport|Basic Onsite)\b/gi).map(m => [Number(m[1]), "ans"] as const),
    ...all(text, /\b(\d\d) mois retour atelier/gi).map(m => [Number(m[1]), "mois"] as const),
    ...all(text, /[,/] ?(\d) ?yr$/gi).map(m => [Number(m[1]), "ans"] as const),
  ].map(([count, unit]) => (/^m/i.test(unit) ? count / 12 : count))
  const years = only(found)
  return years && Number.isInteger(years) ? `${years} an${years > 1 ? "s" : ""}` : undefined
}

/** D’après la gamme du constructeur, dans l’ordre et dans le nom seulement : un clavier « Dell Pro » accompagne aussi des tours familiales. */
const USAGES: [string, RegExp][] = [
  ["Gaming", /\bgaming\b|\bROG\b|\bTUF\b|\bOMEN\b|\bvictus\b|\blegion\b|\bLOQ\b|\braider\b/i],
  ["Station de travail", /\bprecision\b|\bpro max\b|\bzbook\b|\bthinkstation\b/i],
  ["Professionnel", /\blatitude\b|\bdell pro\b|\bvostro\b|\boptiplex\b|\ball-in-one pro\b|\belite ?book\b|\bprobook\b|\bhp (?:2-en-1 )?(?:hp )?elite\b|\bproone\b|\bhp pro\b|\bhp mini \d|\bhp 2\d0 g\d|\bthink(?:pad|book|centre)\b|\bexpertbook\b|\blenovo v1\d\b/i],
  ["Grand public", /\bvivobook\b|\bzenbook\b|\basus [rsx]\d{3}|\bideapad\b|\bideacentre\b|\byoga\b|\bpavilion\b|\bspectre\b|\bomnibook\b|\bhp laptop\b|\bhp (?:all-in-one|aio)(?: ai)? \d\d-|\bxps\b|\bdell tower plus\b|\bmatebook d/i],
]

function form(text: string, category: string | null) {
  if (category === "cat-servers") return /\bpoweredge r\d|\b\dU\b/i.test(text) ? "Rack" : /\bpoweredge t\d|\btour\b|\btower\b/i.test(text) ? "Tour" : undefined
  if (/\ball-in-one\b|\baio\b|\btout-en-un\b|\bneo 50a\b/i.test(text)) return "Tout-en-un"
  if (/\btiny\b|\bhp mini\b|\bmini pc\b|\bmicro form\b/i.test(text)) return "Mini PC"
  if (/\bSFF\b|\bsmall form\b/i.test(text)) return "Format compact"
  return /\btower\b|\bMT\b|\btour\b|\bneo 50t\b/i.test(text) ? "Tour" : undefined
}

// ---- Écran ------------------------------------------------------------------

const PIXELS: Record<string, string> = {
  "1366x768": "HD", "1280x800": "WXGA", "1600x900": "HD+", "1920x1080": "Full HD", "1920x1200": "WUXGA", "1920x1280": "WUXGA+", "2240x1400": "2,2K",
  "2560x1440": "QHD", "2560x1600": "WQXGA", "2880x1800": "3K", "3840x2160": "4K",
}
/** Dimensions affichées à côté des sigles, que peu d’acheteurs connaissent. */
export const RESOLUTION_HINTS: Record<string, string> = Object.fromEntries(Object.entries(PIXELS).map(([size, name]) => [name, size.replace("x", " × ")]))

function screen(text: string, type: string) {
  const laptop = type === "Ordinateur portable"
  const [min, max] = laptop ? [11, 18.5] : type === "Smartphone" ? [4, 8] : type === "Tablette" ? [7, 15] : [15, 100]
  // La taille suivie de son unité, ou juste avant la définition : « 15,6 FHD », « 21.5 FHD », « 14 Tactile FHD ».
  const sizes = [
    ...all(text, /(?<![\d.,x])(\d{1,2}(?:[.,]\d{1,2})?) ?(?:"|pouces|inch\b)/gi),
    ...all(text, /(?<![\d.,x])(\d{2}(?:[.,]\d)?)(?= (?:tactile )?F?HD\b)/gi),
    ...all(text, /\d ?cm \((\d{2}(?:[.,]\d)?) ?(?:"|pouces)?\)/gi),
  ].map(m => ({ at: m.index, size: number(m[1]) })).filter(({ size, at }) => size >= min && size <= max
    // Sac, sacoche ou écran offerts avec l’ordinateur.
    && !/(?:sac à dos|\+ lenovo) *$/i.test(text.slice(Math.max(0, at - 14), at)))
  // Sans taille annoncée, un écran garde sa définition, sa dalle et sa fréquence.
  if (!sizes.length) return type === "Écran" ? display(text) : {}

  // « DELL 24" Monitor – 23.8" » : la mesure exacte l’emporte sur la taille commerciale.
  const exact = [...new Set(sizes.map(s => s.size))].sort((a, b) => Number(Number.isInteger(a)) - Number(Number.isInteger(b)))
  const size = exact[0]
  const coherent = exact.every(other => Math.abs(other - size) < 1)
  const at = Math.min(...sizes.filter(s => s.size === size).map(s => s.at))

  // Le nom du modèle contredit parfois la fiche : un « ThinkBook 14 » de 16 pouces.
  const model = laptop ? /\b(?:thinkbook|vivobook|pro|plus|slim \d|thinkpad [a-z]?) ?(1[3-8])\b/i.exec(text.slice(0, 40)) : null
  if (!coherent || (model && Math.abs(Number(model[1]) - size) >= 1.5)) return {}

  // La définition, la dalle et la fréquence se lisent près de la taille, jamais dans la webcam ou les ports.
  const from = Math.max(0, at - 42)
  const zone = (text.slice(from, at).replace(/^.*(?:webcam|cam[ée]ra|HDMI|RAM|SSD|DDR\d)/i, "") + text.slice(at, at + 230))
    .replace(/(?<=.{30})(?:webcam|cam[ée]ra|FHD ?\+? ?IR|FHD cam|HDMI|VGA|display ?port|wi-?fi|WLAN|carte|NVIDIA|\bUSB\b).*$/i, "")
  return { "attr-screen": `${String(size).replace(".", ",")} pouces`, ...display(zone) }
}

/** Définition, dalle et fréquence d’un passage qui ne décrit que l’écran. */
function display(zone: string): Specs {
  const dimensions = /\b(\d) ?(\d{3}) ?x ?(\d) ?(\d{3})\b|\b(\d{4}) ?x ?(\d{3,4})(?!\d)/i.exec(zone)
  const pixels = dimensions ? PIXELS[dimensions[1] ? `${dimensions[1]}${dimensions[2]}x${dimensions[3]}${dimensions[4]}` : `${dimensions[5]}x${dimensions[6]}`] : undefined
  const named = /\bWUXGA\b|\bFHD\+/i.test(zone) ? "WUXGA" : /\bWQXGA\b/i.test(zone) ? "WQXGA" : /\b(?:4K|UHD)\b/i.test(zone) ? "4K" : /\b3K\b/i.test(zone) ? "3K"
    : /\bQHD\b/i.test(zone) ? "QHD" : /\bFHD\b|\bfull HD\b|\b1080p\b/i.test(zone) ? "Full HD" : /\bHD\b/.test(zone) ? "HD" : undefined
  const rates = all(zone, /(\d{2,3}) ?Hz\b/gi).map(m => Number(m[1])).filter(rate => rate >= 50 && rate <= 500)
  return {
    "attr-resolution": dimensions ? pixels : named,
    "attr-panel": /\bOLED\b/i.test(zone) ? "OLED" : /\bIPS\b/i.test(zone) ? "IPS" : /\bVA\b/.test(zone) ? "VA" : /\bTN\b/.test(zone) ? "TN" : undefined,
    "attr-refresh": rates.length ? Math.max(...rates) + " Hz" : undefined,
  }
}

/** Sacs : tailles d’ordinateur courantes comprises dans l’intervalle annoncé (« 14-16 », « 13 to 13,9 »). */
function bagSizes(text: string) {
  const range = /\b(1[0-7])(?:[.,]\d)? ?(?:-|to|\/) ?(1[0-7](?:[.,]\d)?)\b/i.exec(text)
  const one = /\b(1[0-7](?:[.,]\d)?) ?(?:"|P\b|-inch|$| )/i.exec(text.replace(/\bB210\b|\bT210\b/g, ""))
  if (!range && !one) return undefined
  const low = number(range ? range[1] : one![1]), high = number(range ? range[2] : one![1])
  return joined([13.3, 14, 15.6, 16].map(size => size >= low && size <= high && `${String(size).replace(".", ",")} pouces`))
}

// ---- Impression -------------------------------------------------------------

function printing(text: string, type: string): Specs {
  const lower = text.toLowerCase()
  if (type === "Papier" || type === "Scanner") return { "attr-print-format": /\bA3\b/.test(text) ? "A3" : /\bA4\b/.test(text) ? "A4" : undefined, "attr-connect": type === "Scanner" ? links(text) : undefined }
  const tech = /\becotank\b|\bsmart tank\b|r[ée]servoirs?\b/.test(lower) ? "Réservoir d’encre"
    : /jet d'encre|deskjet|officejet|designjet/.test(lower) ? "Jet d’encre"
    : /aiguilles|\d+aig\b|matricielle/.test(lower) ? "Matricielle"
    : /\btm-t\d/.test(lower) ? "Thermique"
    : /laser|\blj pro\b|i-sensys|imagerunner/.test(lower) ? "Laser" : undefined
  if (type !== "Imprimante") return { "attr-print-tech": tech, "attr-print-format": type === "Traceur" ? /\bA[01]\b/.exec(text)?.[0] : undefined, "attr-connect": links(text) }

  // « 18/4 ppm » donne deux vitesses, en noir et en couleur. Un écran tactile couleur ne dit rien de l’impression.
  const printed = lower.replace(/tactile couleur/g, "")
  const color = /\bcolou?r\b|\bcouleur\b|\d ?(?:ppm)? ?\/ ?\d+(?:,\d)? ?ppm\b/.test(printed) || /\bimagerunner c\d/.test(lower) ? "Couleur"
    : /\bmono(?:chrome?|crom)?\b|\blaser noir\b|\bimagerunner \d|laserjet|\blj pro\b/.test(lower) ? "Noir et blanc" : undefined

  // Code HP après le numéro : f = fax, n = réseau, w = Wi-Fi, s = chargeur de documents, d = recto verso.
  const code = /^hp\b/.test(lower) ? /(?:\b[mp]*|\bcp)?\d{3,4}([a-z]{1,4})(?=\d*\b)/.exec(lower.replace(/\d+[/ ]?\d*ppm/g, ""))?.[1] ?? "" : ""
  const several = /\bmfp\b|multifonctions?|\bcopie\b|\bcopier\b|\bcopy\b|all in one|\bscan\b/.test(lower)
  const fax = /\bfax\b|\(?impression, num[ée]risation, copie, t[ée]l[ée]copie/.test(lower) || (several && /f[dn]/.test(code))
  return {
    "attr-print-tech": tech,
    "attr-print-color": color,
    // « Imprimante Photo… multifonction » se contredit.
    "attr-print-functions": /imprimante photo/.test(lower) && several ? undefined
      : fax ? "Multifonction avec fax" : several ? "Multifonction"
      : tech === "Matricielle" || /\bsfp\b/.test(lower) || (/^hp\b/.test(lower) && tech === "Laser") ? "Impression seule" : undefined,
    "attr-print-format": /\bA3\b/.test(text) ? "A3" : /\bA4\b/.test(text) ? "A4" : undefined,
    "attr-connect": links(text, code),
  }
}

/** Wi-Fi Direct relie un téléphone à l’imprimante, sans réseau : il ne compte pas comme Wi-Fi. */
function links(text: string, code = "") {
  const usual = text.replace(/wi-?fi ?direct|connexion directe sans fil/gi, "")
  const wifi = code ? code.includes("w") : /\bwi-?fi\b|\bsans fil\b|\b802\.11/i.test(usual)
  return joined([wifi && "Wi-Fi", (/\bethernet\b|\br[ée]seau\b|\b\d*base-?t|\bRJ-?45\b/i.test(usual) || /n/.test(code)) && "Ethernet", /\bUSB|USB\b/i.test(usual) && "USB"])
}

const INKS: [string, RegExp][] = [
  ["Cyan clair", /\bcyan clair\b/], ["Magenta clair", /\bmagenta clair\b/], ["Cyan", /\bcyan\b|\bgi-\d+ c\b/], ["Magenta", /\bmagenta\b|\bgi-\d+ m\b/],
  ["Jaune", /\byellow\b|\bjaune\b|\bgi-\d+ y\b/], ["Noir", /\bblack\b|\bnoire?\b|\b(?:pg)?bk\b/], ["Trois couleurs", /\bcartouche couleur\b/],
]

// ---- Couleur, connexion et formats des autres familles ----------------------

const COLORS: [string, RegExp][] = [
  ["Violet", /\bviolet\b/], ["Rose", /\brose\b|\bpink\b/], ["Bleu", /\bbleu\b|\bblue\b|\bnavy\b/], ["Vert", /\bgreen\b|\bolive\b/], ["Jaune", /\blemon\b/],
  ["Noir", /\bblack\b|\bblk\b|\bnoir\b/], ["Blanc", /\bwhite\b|\bwihte\b|\bblanc\b/], ["Argent", /\bsilver\b/],
  ["Gris", /\bgr[ae]y\b|\bgris(?:e|\b)|\bgraphite?\b|\blight ?gray\b|\bcharcoal\b|\bgrey(?:fra)?\b/],
]
function color(text: string) {
  const lower = text.toLowerCase().replace(/galaxy buds.*$/, "").replace(/grey keys.*$/, "")
  const found = COLORS.filter(([, pattern]) => pattern.test(lower)).map(([name]) => name)
  // « GRIS Noir » ou « GRIS Clair » : une nuance de gris, pas deux couleurs.
  if (/\bgris noir\b/.test(lower)) return "Gris"
  return found.length <= 2 ? joined(found) : undefined
}

function peripheral(text: string) {
  const lower = text.toLowerCase()
  const bluetooth = /\bblue?tooth\b|\bbt(?:\d|\b)/.test(lower)
  const wireless = bluetooth || /\bwireless\b|\bsans fil\b|\b2[.,]4 ?ghz\b/.test(lower)
  const wired = /\bwrd\b|\bcorded\b|\bfilaire\b|\bavec fil\b/.test(lower)
  if (wireless && wired) return undefined
  return joined([wireless && "Sans fil", bluetooth && "Bluetooth", wired && "Filaire", !wireless && /\busb\b(?!-[ac])/.test(lower) && "USB"])
}

function ports(text: string) {
  const match = /\b(\d{1,2}) ?(?:-port|ports)\b(?! (?:sfp|wan|lan))/i.exec(text.replace(/avec \d+ ports|\+ \d+ ports?/gi, ""))
  // « 48G Switch 24p PoE » : 48 ports, dont 24 alimentés.
  const model = /\b(\d{1,2})G\b(?! ?SFP)(?!\W*(?:lte|ram))/.exec(text.replace(/,\s*\dG\b.*/, ""))
  const huawei = /^HUAWEI S\d{3}\w?-(\d{2})/.exec(text)
  const catalyst = /\bcatalyst \d{4} (\d{2})\b/i.exec(text)
  const count = Number((huawei ?? catalyst ?? model ?? match)?.[1])
  return count >= 4 ? count + " ports" : undefined
}

function poe(text: string) {
  if (/\bPoE\b/i.test(text)) return "Oui"
  // Chez Aruba Instant On, une puissance dans le nom est toujours celle du PoE.
  if (/\bAruba (?:IOn|Instant On)\b.*\b\d{2,3}W\b/i.test(text)) return "Oui"
  // Chez Huawei, la lettre après le nombre de ports l’indique : T ou S sans PoE, P avec.
  return /^HUAWEI S\d{3}\w?-\d{2}S?T/.test(text) ? "Non" : undefined
}

/** 802.11n = Wi-Fi 4, 802.11ac = Wi-Fi 5 ; « Wi-Fi 6 » doit être écrit. */
const wifi = (text: string) => /\bwi-?fi ?7\b/i.test(text) ? "Wi-Fi 7" : /wi-?fi ?6\b/i.test(text) ? "Wi-Fi 6"
  : /\bAC\d{3,4}\b|802\.11 ?(?:\w\/)*ac\b/i.test(text) ? "Wi-Fi 5" : /\bN300\b|\bwireless N\b|802\.11 ?b\/g\/n/i.test(text) ? "Wi-Fi 4" : undefined

/** « ELLIPSE ECO 650 », « 9E3000I » : le nombre du modèle est la puissance en VA. */
function power(text: string) {
  const written = only(all(text, /\b(\d{3,5}) ?VA\b/gi).map(m => m[1]))
  const model = /\b(?:5E|5SC|9E|ECO) ?(\d{3,5})/.exec(text)?.[1]
  const value = written ?? (/\bVA\b/i.test(text) ? undefined : model)
  return value ? value + " VA" : undefined
}

function capacity(text: string, type: string) {
  if (type === "Smartphone" || type === "Tablette") {
    const match = /\d ?(?:Go|GB) ?\+ ?(\d{2,4})(?: ?(?:Go|GB))?\b/i.exec(text) ?? /octa core (\d{2,4}) ?Go/i.exec(text)
    return match ? match[1] + " Go" : undefined
  }
  const match = only(all(text, /\b(\d{1,4}) ?(Go|GB|To|TB)\b/gi).map(m => `${m[1]} ${/^t/i.test(m[2]) ? "To" : "Go"}`))
  return match
}

const phoneRam = (text: string) => { const match = /"[^"]*?\b(\d{1,2}) ?(?:Go|GB)\b/i.exec(text); return match ? match[1] + " Go" : undefined }

/** Accepte « 10 Postes », « 5 POST », « 10 POSTE ». */
const seats = (text: string) => { const match = /\b(\d{1,3}) ?POST(?:E|ES)?\b/i.exec(text); return match ? `${match[1]} poste${match[1] === "1" ? "" : "s"}` : undefined }

// ---- Lecture ----------------------------------------------------------------

export type Designation = { name: string; description?: string | null; category?: string | null }

/** Texte complet du produit, sans la référence interne du fournisseur ni la répétition du nom. */
function designation({ name, description }: Designation) {
  const text = plain(splitSupplierReference(description).text)
  const title = plain(name)
  return text.startsWith(title) ? text : text ? `${title}, ${text}` : title
}

export function readSpecs(product: Designation): Specs {
  const text = designation(product)
  const category = product.category ?? null
  const type = productType(text, category)
  if (!type) return {}
  const specs: Specs = { "attr-product-type": type, ...details(text, type, category) }
  return Object.fromEntries(Object.entries(specs).filter(([, value]) => value)) as Specs
}

function details(text: string, type: string, category: string | null): Specs {
  switch (type) {
    case "Ordinateur portable": case "Ordinateur de bureau": case "Serveur": {
      const shape = type === "Ordinateur portable" ? undefined : form(text, category)
      return {
        "attr-form": shape, "attr-usage": type === "Serveur" ? undefined : USAGES.find(([, pattern]) => pattern.test(text.slice(0, 60)))?.[0],
        "attr-processor": processor(text), "attr-ram": ram(text), "attr-storage": storage(text),
        "attr-gpu": type === "Serveur" ? undefined : graphics(text), "attr-os": system(text), "attr-warranty": warranty(text),
        // L’écran vendu avec une tour n’est pas une caractéristique de l’ordinateur.
        ...(type === "Ordinateur portable" || shape === "Tout-en-un" ? screen(text, type) : {}),
      }
    }
    case "Écran": case "Téléviseur": return { ...screen(text, type), "attr-warranty": warranty(text) }
    case "Vidéoprojecteur": return { "attr-resolution": /\bWXGA\b/.test(text) ? "WXGA" : /\bWUXGA\b/.test(text) ? "WUXGA" : undefined }
    case "Smartphone": case "Tablette": return {
      "attr-screen": screen(text, type)["attr-screen"], "attr-ram": phoneRam(text), "attr-capacity": capacity(text, type),
      "attr-connect": only(all(text, /\b([45]G)\b/g).map(m => m[1])), "attr-color": color(text),
    }
    case "Imprimante": case "Imprimante de tickets": case "Traceur": case "Scanner": case "Papier": return printing(text, type)
    case "Toner": case "Cartouche": case "Bouteille d’encre": return { "attr-color": INKS.find(([, pattern]) => pattern.test(text.toLowerCase()))?.[0] }
    case "Switch": return { "attr-ports": ports(text), "attr-poe": poe(text) }
    case "Point d’accès Wi-Fi": return { "attr-wifi": wifi(text), "attr-poe": poe(text) }
    case "Routeur": case "Répéteur Wi-Fi": case "Adaptateur Wi-Fi": case "Système Wi-Fi maillé": case "CPL": return { "attr-wifi": wifi(text) }
    case "Onduleur": case "Régulateur de tension": return { "attr-power": power(text) }
    case "Clé USB": case "Mémoire RAM": case "SSD externe": case "SSD interne": case "Disque dur externe": case "Disque dur interne": return { "attr-capacity": capacity(text, type) }
    case "Antivirus": return { "attr-seats": seats(text) }
    // Rangé avec les portables, un sac « 14-16 » ne doit pas répondre à « écran de 14 pouces ».
    case "Sac et sacoche": return { "attr-screen": LABELS[category ?? ""]?.["attr-screen"] ? bagSizes(text) : undefined, "attr-color": color(text) }
    case "Souris": case "Clavier": case "Clavier et souris": case "Casque": case "Écouteurs": case "Haut-parleur": case "Webcam": return { "attr-connect": peripheral(text), "attr-color": color(text) }
    case "Adaptateur": case "Pointeur laser": return { "attr-color": color(text) }
    default: return {}
  }
}

/** Valeurs lues, remplacées une à une par celles qui sont enregistrées. */
export function specsOf(product: Designation & { stored?: unknown }): Record<string, string> {
  const stored = product.stored && typeof product.stored === "object" && !Array.isArray(product.stored) ? Object.entries(product.stored) : []
  const kept = stored.flatMap(([id, value]) => (typeof value === "string" || typeof value === "number") && String(value).trim() ? [[id, String(value).trim()]] : [])
  return { ...readSpecs(product), ...Object.fromEntries(kept) }
}

/** Processeur, mémoire, disque et écran d’un ordinateur, affichés sur sa carte. Rien n’apparaît s’ils sont inconnus. */
export function highlights({ name, description }: Designation, specs: Record<string, string>): string[] {
  const family = specs["attr-processor"]
  const model = family && processorModel(name, description)
  return [
    // Le modèle exact, s’il appartient bien à la famille annoncée.
    model && model.startsWith(family.replace(/^(?:Intel|AMD) /, "")) ? model : family,
    specs["attr-ram"] && specs["attr-ram"] + " de RAM", specs["attr-storage"], specs["attr-screen"],
  ].filter((value): value is string => Boolean(value))
}

// ---- Ordre des valeurs ------------------------------------------------------

const ORDERS: Record<string, string[]> = {
  "attr-processor": ["Intel N-series", "Intel Celeron", "Intel Pentium", "Intel Core i3", "Intel Core i5", "Intel Core i7", "Intel Core i9", "Intel Core 3", "Intel Core 5", "Intel Core 7", "Intel Core 9",
    "Intel Core Ultra 5", "Intel Core Ultra 7", "Intel Core Ultra 9", "Intel Xeon", "AMD Ryzen 3", "AMD Ryzen 5", "AMD Ryzen 7", "AMD Ryzen 9", "AMD Ryzen AI 5", "AMD Ryzen AI 7", "AMD Ryzen AI 9"],
  "attr-usage": ["Professionnel", "Station de travail", "Gaming", "Grand public"],
  "attr-form": ["Tour", "Format compact", "Mini PC", "Tout-en-un", "Rack"],
  "attr-gpu": ["Intégrée"],
  "attr-os": ["Windows 11 Pro", "Windows 11 Famille", "Windows 11", "Windows 10 Pro", "Windows 10 Famille", "Windows 10", "Ubuntu", "Sans système (FreeDOS)"],
  "attr-resolution": ["HD", "HD+", "WXGA", "Full HD", "WUXGA", "WUXGA+", "2,2K", "QHD", "WQXGA", "3K", "4K"],
  "attr-print-functions": ["Impression seule", "Multifonction", "Multifonction avec fax"],
  "attr-print-format": ["A4", "A3", "A1", "A0"],
  "attr-poe": ["Oui", "Non"],
  "attr-connect": ["Sans fil", "Bluetooth", "Filaire", "Wi-Fi", "Ethernet", "USB"],
}
/** Unités ramenées à une même échelle : 512 Go avant 1 To, 6 mois avant 1 an. */
const UNITS: Record<string, number> = { to: 1024, an: 12, ans: 12 }

/** Rang d’une valeur : son ordre connu, sinon sa grandeur. undefined pour une valeur sans ordre propre. */
export function rank(id: string, value: string): number | undefined {
  const known = ORDERS[id]?.indexOf(value) ?? -1
  if (known >= 0) return known
  const match = /^(?:(\d+) x )?(\d+(?:,\d+)?)\s*([a-z]+)?/i.exec(value)
  if (!match || id === "attr-print-format") return undefined
  // À capacité égale, le SSD passe avant le disque dur et le disque seul avant la paire.
  return Number(match[1] ?? 1) * number(match[2]) * (UNITS[match[3]?.toLowerCase() ?? ""] ?? 1) + (/HDD/.test(value) ? 0.5 : 0) + (match[1] ? 0.25 : 0)
}
