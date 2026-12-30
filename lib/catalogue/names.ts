import "server-only"
import NAMES from "../../data/noms.json"
import { describeProduct } from "./text"

const names: Record<string, string> = NAMES

/**
 * Désignations fausses dans le fichier du fournisseur, corrigées d’après la page du fabricant ou du fournisseur à la même référence :
 * couleur de la M171, sac à dos Lenovo B210, sac Dell CP5625G, Kaspersky Plus, routeur Archer AX72. Leurs filtres se lisent dans le nom corrigé.
 */
const CORRECTED = new Set(["EK-BTQ-0197", "EK-BTQ-0450", "EK-BTQ-0493", "EK-BTQ-0636", "EK-BTQ-0681"])

/**
 * Nom et caractéristiques affichés. Les désignations importées du fournisseur reçoivent le nom clair de data/noms.json,
 * retrouvé par notre référence (SKU). Un nom saisi dans l’administration est toujours respecté.
 */
export function presentProduct(row: { sku: unknown; name: string; description: string | null | undefined }) {
  const { imported, ...text } = describeProduct(row.name, row.description)
  const clear = imported && typeof row.sku === "string" && Object.hasOwn(names, row.sku) ? names[row.sku] : undefined
  const wrong = clear !== undefined && CORRECTED.has(row.sku as string)
  return { ...text, name: clear ?? text.name, specs: wrong ? [] : text.specs,
    designation: wrong ? { name: clear, description: clear } : { name: row.name, description: row.description } }
}

/** Mots que les acheteurs tapent sans qu’ils figurent dans le nom : « data show » pour un vidéoprojecteur. */
const ALSO: [RegExp, string][] = [
  [/^PC portable/, "ordinateur portable laptop"], [/^(?:PC|Mini PC) (?:de bureau|tout-en-un|HP|Lenovo)/, "ordinateur bureau unite centrale desktop"],
  [/gamer/, "gaming"], [/^Écran(?! de projection)/, "moniteur ecran pc"], [/^Vidéoprojecteur/, "data show datashow projecteur"], [/^Écran de projection/, "data show projecteur"],
  [/^(?:Toner|Cartouche|Bouteille d’encre)/, "cartouche toner encre consommable imprimante"], [/^Clé USB/, "flash disque"], [/^SSD|^Disque dur/, "disque dur stockage"],
  [/^Sac|^Sacoche/, "cartable sac pc portable"], [/^Smartphone/, "telephone gsm portable"], [/^Traceur/, "imprimante grand format plotter"],
  [/^Onduleur/, "ups"], [/^Point d’accès|^Répéteur/, "wifi borne"], [/Wi-Fi/, "wifi"], [/^Copieur/, "photocopieur imprimante"], [/^Casque/, "ecouteurs micro"],
]
export const searchWords = (name: string) => ALSO.filter(([pattern]) => pattern.test(name)).map(([, words]) => words).join(" ")
