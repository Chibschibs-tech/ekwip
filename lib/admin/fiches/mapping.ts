import type { TechnicalGroup } from "../../catalogue/fiche"
import type { Feature, Sheet } from "./parse"

/**
 * Caractéristiques Icecat vers le vocabulaire commun de la boutique (identifiants de la table attributes).
 * Les numéros sont ceux de la taxonomie Icecat, plus stables que les libellés traduits.
 * Une valeur hors du vocabulaire n’est pas convertie : elle reste seulement dans la fiche technique.
 */
export const NAMES: Record<string, string> = {
  "attr-processor": "Processeur", "attr-ram": "Mémoire RAM", "attr-storage": "Stockage", "attr-screen": "Taille d’écran",
  "attr-resolution": "Définition", "attr-gpu": "Carte graphique", "attr-os": "Système", "attr-usage": "Usage", "attr-form": "Format",
  "attr-refresh": "Fréquence", "attr-panel": "Type de dalle", "attr-print-tech": "Technologie", "attr-print-color": "Couleur",
  "attr-print-functions": "Fonctions", "attr-print-format": "Format papier", "attr-connect": "Connexion", "attr-product-type": "Type de produit",
  "attr-ports": "Nombre de ports", "attr-poe": "PoE", "attr-power": "Puissance", "attr-capacity": "Capacité", "attr-color": "Couleur du produit",
}
export type Attributes = Record<string, string>

type Kind = "computer" | "monitor" | "printer" | "consumable" | "ups" | "network" | "storage" | "accessory" | "other"
const KINDS: [RegExp, Kind][] = [
  [/laptop|ordinateurs? portables?$|^pcs?\b|stations? de travail|tout[- ]en[- ]un|mini.?pc|client l[ée]ger/i, "computer"],
  [/[ée]crans? plats? de pc|moniteurs?/i, "monitor"],
  [/toner|encre pour|recharges? d.encre|cartouches?|consommable/i, "consumable"],
  [/^imprimantes?|multifonctions?/i, "printer"],
  [/onduleur|alimentations? d.[ée]nergie non interruptibles?|ups\b/i, "ups"],
  [/commutateur|switch|routeur|points? d.acc[èe]s|r[ée]seau/i, "network"],
  [/disques?|ssd|cl[ée]s? usb|modules? de m[ée]moire|stockage/i, "storage"],
  [/souris|clavier|casque|[ée]couteur|sacoche|sacs?\b|webcam|station.{0,6}accueil|haut-parleur|enceinte/i, "accessory"],
]
const IDS: Record<number, Kind> = { 151: "computer", 2282: "computer", 222: "monitor", 235: "printer", 304: "printer", 228: "printer", 7408: "consumable", 817: "ups", 3982: "network", 195: "accessory", 1285: "accessory", 1637: "accessory" }
export const kindOf = (category: Sheet["category"]): Kind =>
  IDS[category.id] ?? KINDS.find(([pattern]) => pattern.test(category.name))?.[1] ?? "other"

const TYPES: [RegExp, string][] = [
  [/toner/i, "Toner"], [/recharges? d.encre/i, "Bouteille d’encre"], [/cartouches?/i, "Cartouche"], [/^imprimantes?/i, "Imprimante"],
  [/commutateur|switch/i, "Switch"], [/points? d.acc[èe]s/i, "Point d’accès Wi-Fi"], [/routeur/i, "Routeur"],
  [/souris/i, "Souris"], [/clavier/i, "Clavier"], [/casque|[ée]couteur/i, "Casque"], [/sacoche|sacs?\b/i, "Sac et sacoche"],
]

const integer = (value: string | undefined) => (value === undefined ? NaN : Number(value.replace(/[\s\u202f]/g, "").replace(",", ".")))
const isNo = (value: string | undefined) => value === undefined || /^(non|n|no|indisponible|aucun)$/i.test(value)
const isYes = (value: string | undefined) => /^(oui|o|y|yes)$/i.test(value ?? "")

export function processor(text: string): string | undefined {
  const value = text.replace(/[®™©]|\((?:r|tm)\)/gi, "").replace(/\s+/g, " ").trim()
  const match = /^(?:intel )?core (i[3579]|ultra [3579]|[3579])\b/i.exec(value)
  if (match) return "Intel Core " + match[1].toLowerCase().replace("ultra", "Ultra")
  const ryzen = /^(?:amd )?ryzen (ai )?(\d)\b/i.exec(value)
  if (ryzen) return `AMD Ryzen ${ryzen[1] ? "AI " : ""}${ryzen[2]}`
  const apple = /^(?:apple )?m(\d)\b/i.exec(value)
  if (apple && /apple/i.test(value)) return "Apple M" + apple[1]
  if (/xeon/i.test(value)) return "Intel Xeon"
  if (/^(?:intel )?n(?:-series|\d{2,3})?$|^intel processor n\d+/i.test(value)) return "Intel N-series"
  if (/^(?:intel )?celeron\b/i.test(value)) return "Intel Celeron"
}

export function capacity(text: string | undefined): string | undefined {
  const match = /^(\d+(?:[.,]\d+)?)\s*(go|gb|to|tb)$/i.exec(text ?? "")
  if (!match) return
  const amount = integer(match[1])
  const tera = /^t/i.test(match[2])
  if (!tera && amount >= 1000) return `${String(Math.round(amount / 100) / 10).replace(".", ",").replace(/,0$/, "")} To`
  return `${String(amount).replace(".", ",")} ${tera ? "To" : "Go"}`
}

const RESOLUTIONS: Record<string, string> = {
  "1366x768": "HD", "1280x800": "WXGA", "1600x900": "HD+", "1920x1080": "Full HD", "1920x1200": "WUXGA", "1920x1280": "WUXGA+", "2240x1400": "2,2K",
  "2560x1440": "QHD", "2560x1600": "WQXGA", "2880x1800": "3K", "3840x2160": "4K",
}
const COLORS = /^(noir|blanc|gris|argent|bleu|rouge|vert|rose|or|violet|jaune|orange|marron|beige|graphite)$/i

/** Valeurs proposées pour les filtres de la boutique. Rien n’est déduit d’un champ absent. */
export function toAttributes(sheet: Sheet): Attributes {
  const all = new Map<number, Feature>()
  for (const feature of sheet.groups.flatMap(group => group.features)) if (!all.has(feature.id)) all.set(feature.id, feature)
  const v = (id: number) => all.get(id)?.value
  const kind = kindOf(sheet.category)
  const values: Record<string, string | undefined> = {}

  if (kind === "computer") {
    values["attr-processor"] = processor(v(2196) ?? "")
    values["attr-ram"] = capacity(v(11381))
    const media = v(11441)
    const size = capacity(v(3318))
    if (size && /^(ssd|hdd)$/i.test(media ?? "")) values["attr-storage"] = `${size} ${media!.toUpperCase()}`
    const discrete = v(9018)
    if (!isNo(discrete)) values["attr-gpu"] = /^nvidia/i.test(discrete!) ? discrete!.replace(/geforce /i, "").replace(/^nvidia/i, "NVIDIA") : discrete
    else if (isYes(v(9997)) && all.has(27905) && isNo(v(27905))) values["attr-gpu"] = "Intégrée"
    values["attr-os"] = system(v(3233))
    const market = v(9021) ?? ""
    values["attr-usage"] = /^station de travail$/i.test(market) ? "Station de travail" : /^gaming$|^jeux?$/i.test(market) ? "Gaming"
      : /^professionnel$|^entreprise$/i.test(market) ? "Professionnel" : /^tous les jours$|^maison$/i.test(market) ? "Grand public" : undefined
    const shape = [...all.values()].find(feature => /ch[âa]ssis/i.test(feature.name))?.value ?? ""
    values["attr-form"] = sheet.category.id === 2282 || /tout[- ]en[- ]un|all-in-one/i.test(v(14052) ?? "") ? "Tout-en-un"
      : /mini.?pc|^micro$|usff|tiny/i.test(shape) ? "Mini PC" : /small form|sff|compact/i.test(shape) ? "Format compact" : /tour|tower/i.test(shape) ? "Tour" : undefined
  }
  if (kind === "computer" || kind === "monitor") {
    const inches = /\((\d{1,2}(?:[.,]\d{1,2})?)\s*(?:"|''|”|pouces)\)/.exec(v(944) ?? "")?.[1]
    if (inches) values["attr-screen"] = inches.replace(".", ",").replace(/,0$/, "") + " pouces"
    values["attr-resolution"] = RESOLUTIONS[(v(1585) ?? "").toLowerCase().replace(/pixels?|\s/g, "")]
    const hertz = /^(\d{2,3})\s*hz$/i.exec(v(7450) ?? "")
    if (hertz) values["attr-refresh"] = hertz[1] + " Hz"
    const panel = /^(ips|va|tn|oled)$/i.exec(v(15285) ?? "")
    if (panel) values["attr-panel"] = panel[1].toUpperCase()
  }
  if (kind === "printer") {
    const technology = v(78) ?? ""
    values["attr-print-tech"] = isYes(v(39107)) ? "Réservoir d’encre" : /laser/i.test(technology) ? "Laser" : /jet d.encre|inkjet/i.test(technology) ? "Jet d’encre"
      : /matric|dot matrix/i.test(technology) ? "Matricielle" : /thermi/i.test(technology) ? "Thermique" : undefined
    const color = [v(11422), v(46)].find(value => value !== undefined) ?? ""
    const inks = v(2037)
    values["attr-print-color"] = /couleur/i.test(color) || isYes(color) ? "Couleur" : /mono|noir/i.test(color) || (color && isNo(color)) ? "Noir et blanc"
      : inks ? (/^noir$/i.test(inks) ? "Noir et blanc" : /,/.test(inks) ? "Couleur" : undefined) : undefined
    if (all.has(12024) || all.has(12021)) {
      const several = !isNo(v(12024)) || !isNo(v(12021))
      values["attr-print-functions"] = !several ? "Impression seule" : isNo(v(12022)) ? "Multifonction" : "Multifonction avec fax"
    }
    const paper = /^A[34]$/.exec(v(17727) ?? "")
    if (paper) values["attr-print-format"] = paper[0]
    const links = [isYes(v(3239)) && "Wi-Fi", isYes(v(1347)) && "Ethernet", (isYes(v(23798)) || integer(v(2308)) > 0) && "USB"].filter(Boolean)
    if (links.length) values["attr-connect"] = links.join(" · ")
  }
  if (kind === "network") {
    const ports = integer(v(2312))
    if (/commutateur|switch/i.test(sheet.category.name) && ports > 0) values["attr-ports"] = ports + " ports"
    if (all.has(2988)) values["attr-poe"] = isNo(v(2988)) ? "Non" : isYes(v(2988)) ? "Oui" : undefined
  }
  if (kind === "ups") {
    const power = /^(\d+(?:,\d+)?)\s*(k?)va$/i.exec(v(1752) ?? "")
    if (power) values["attr-power"] = `${Math.round(integer(power[1]) * (power[2] ? 1000 : 1))} VA`
  }
  if (kind === "storage") values["attr-capacity"] = capacity(v(5586)) ?? capacity(v(3318)) ?? capacity(v(11381))
  if (kind !== "computer" && kind !== "monitor" && kind !== "ups") values["attr-product-type"] = TYPES.find(([pattern]) => pattern.test(sheet.category.name))?.[1]
  const color = v(1766) ?? ""
  // Dans les imprimantes, ce filtre décrit la couleur de l’encre, pas celle du boîtier.
  if (kind !== "consumable" && kind !== "printer" && COLORS.test(color)) values["attr-color"] = color[0].toUpperCase() + color.slice(1).toLowerCase()

  return Object.fromEntries(Object.entries(values).filter((entry): entry is [string, string] => Boolean(entry[1])))
}

export function system(value: string | undefined): string | undefined {
  if (!value) return
  const windows = /^windows (1[01]) (pro(?:fessionnel)?|home|famille)\b/i.exec(value)
  if (windows) return `Windows ${windows[1]} ${/^pro/i.test(windows[2]) ? "Pro" : "Famille"}`
  if (/freedos|^sans|^non$|^aucun/i.test(value)) return "Sans système (FreeDOS)"
  if (/ubuntu/i.test(value)) return "Ubuntu"
}

// ---- Fiche technique --------------------------------------------------------

/** Emballage, logistique, empreinte carbone : sans intérêt sur une page produit. */
const HIDDEN_GROUPS = new Set([67, 198, 305])
/** Segment commercial, garantie d’un autre pays, code douanier, pays d’origine : à ne pas annoncer au Maroc. */
const HIDDEN = new Set([35183, 9021, 48728, 23731, 3294])
const GROUPS: Record<number, string> = {
  1: "Processeur", 3: "Mémoire", 5: "Écran", 9: "Audio", 12: "Connexions", 14: "Poids et dimensions", 27: "Alimentation", 31: "Clavier et pavé tactile", 47: "Stockage", 90: "Système et logiciels",
  95: "Caméra", 116: "Contenu de la boîte", 143: "Batterie", 144: "Fonctions de la marque", 148: "Présentation", 163: "Carte graphique", 183: "Processeur : détails", 184: "Performances", 185: "Caractéristiques",
}
const LABELS: Record<number, string> = {
  427: "Type de mémoire", 1752: "Puissance apparente", 5932: "Puissance", 7369: "Type de rétroéclairage", 7450: "Fréquence d’actualisation maximale", 9016: "Carte graphique intégrée, modèle",
  9018: "Carte graphique dédiée", 9997: "Carte graphique intégrée", 11149: "Clavier rétroéclairé", 11381: "Mémoire vive", 27905: "Carte graphique dédiée présente", 37918: "Capacité SSD totale",
  46563: "Fréquence turbo des cœurs efficaces", 46564: "Fréquence turbo des cœurs performants", 11424: "Norme d’affichage", 771: "Format",
}
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** Fiche affichée sur la page produit, par thème. `without` retire les thèmes en désaccord avec la désignation du fournisseur. */
export function toTechnicalSheet(sheet: Sheet, without: Set<number> = new Set()): TechnicalGroup[] {
  const groups = new Map<string, Map<string, string>>()
  let left = 200
  for (const group of sheet.groups) {
    if (HIDDEN_GROUPS.has(group.id) || without.has(group.id)) continue
    const name = GROUPS[group.id] ?? capital(group.name || "Autres caractéristiques")
    for (const feature of group.features) {
      if (left <= 0 || HIDDEN.has(feature.id) || /garantie/i.test(feature.name) || /^(indisponible|n\/?a|-+|\.+)$/i.test(feature.value)) continue
      const items = groups.get(name) ?? groups.set(name, new Map()).get(name)!
      const label = LABELS[feature.id] ?? capital(feature.name)
      if (items.has(label)) continue
      items.set(label, feature.value)
      left--
    }
  }
  return [...groups].map(([name, items]) => ({ name, items: [...items] }))
}
