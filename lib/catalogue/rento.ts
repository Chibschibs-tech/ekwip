/**
 * Quels produits de la boutique peuvent aussi se louer avec Rento.
 * Les familles et leur ordre sont ceux de la page /rento (vitrine/rento.mjs).
 * Le nom du produit décide, pas seulement sa catégorie : l’encre est rangée avec les imprimantes,
 * des sacs avec les portables et des écrans avec les ordinateurs de bureau.
 */
export const RENTO_FAMILIES = ["Ordinateurs et stations de travail", "Mobiles et tablettes", "Écrans et périphériques", "Impression"] as const

/** En dessous de ce prix HT, la location n’est pas proposée. */
export const RENTO_FROM = 1000

const NOT_RENTABLE = /\b(ink|encre|cartouches?|toner|papier|clavier|souris|keyboard|mouse|dpi|backpack|briefcase|sacoche|bag|dock|adapter|support|module|scanner|scanjet|imageformula|perfection|ds-\d+|fax|eyeplay|tv|vga|tm-[a-z]\d+)\b|station d.accueil|bottle|lumens|\beb-/i
const MOBILE = /\b(smartphones?|iphone|ipad|tablettes?|galaxy|tab [as]\d)/i
const SCREEN = /\b(monitor|moniteur|think ?vision|écran)\b|\d{2}(?:[.,]\d)?\s?(?:"|''|”|pouces).*\bflat\b/i
const PRINTER = /\b(imprimante|laserjet|laser|mfp|multifonctions?|copieur|imagerunner|i-sensys|pixma|deskjet|officejet|designjet|smart tank|ecotank (?:its )?l\d)/i

/** Position de la famille Rento, ou null si le produit ne se loue pas. */
export function rentoFamily(product: { name: string; category: string | null; price: number }): number | null {
  const { price } = product
  // « Jet d’encre » décrit une imprimante, pas une cartouche.
  const name = product.name.replace(/(?:jet|réservoirs?) d.encre|ink advantage/gi, "")
  const category = product.category ?? ""
  if (price < RENTO_FROM || NOT_RENTABLE.test(name)) return null
  if (MOBILE.test(name)) return 1
  if (SCREEN.test(name) || /écrans?|moniteurs?/i.test(category)) return 2
  if (/ordinateur/i.test(category)) return 0
  if (/imprimante|impression/i.test(category) && PRINTER.test(name)) return 3
  return null
}

const MAX_NAMED = 12

/** Demande de location préremplie. Le formulaire de contact relit ces paramètres (vitrine/interactions.js). */
export function rentoRequest(items: { name: string; sku: string; quantity: number }[]): string {
  const query = new URLSearchParams({ sujet: "rento" })
  for (const { name, sku, quantity } of items.slice(0, MAX_NAMED)) {
    query.append("materiel", `${quantity} × ${name.slice(0, 90).trim()} (réf. ${sku})`)
  }
  const rest = items.slice(MAX_NAMED).reduce((sum, item) => sum + item.quantity, 0)
  if (rest) query.append("materiel", `${rest} autre${rest > 1 ? "s" : ""} équipement${rest > 1 ? "s" : ""} de mon panier`)
  return "/contact?" + query
}
