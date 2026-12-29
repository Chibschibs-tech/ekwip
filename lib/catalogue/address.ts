/**
 * Adresse d’une liste filtrée : ?marque=hp&ram=16-go,32-go. L’ordre des paramètres est fixe, pour qu’une même
 * sélection donne toujours la même adresse. Utilisé sur le serveur et dans le formulaire.
 */
const FIRST = ["q", "marque"], LAST = ["min", "max", "promo", "location", "tri", "page"]
/** Noms déjà pris, y compris par d’anciens liens : aucune caractéristique ne peut les utiliser. */
export const RESERVED = new Set([...FIRST, ...LAST, "search", "filter", "voir"])

/** Tout le catalogue. « /boutique » seul montre la page d’accueil de la boutique. */
export const ALL_PRODUCTS = "/boutique?voir=tout"
/** Adresse d’une liste : sans aucun critère, la liste de la boutique reste une liste. */
export const listAddress = (path: string, query: string) => (path === "/boutique" && !query ? ALL_PRODUCTS : path + query)

const position = (key: string) => FIRST.includes(key) ? FIRST.indexOf(key) - FIRST.length : LAST.indexOf(key) + 1

export function address(entries: Iterable<[string, string]>): string {
  const values = new Map<string, string[]>()
  for (const [key, value] of entries) if (value.trim()) values.set(key, [...values.get(key) ?? [], value.trim()])
  if (values.get("tri")?.[0] === "selection") values.delete("tri")
  const ordered = [...values].sort(([a], [b]) => position(a) - position(b))
  const text = new URLSearchParams(ordered.map(([key, list]) => [key, list.join(",")])).toString().replaceAll("%2C", ",")
  return text ? "?" + text : ""
}
