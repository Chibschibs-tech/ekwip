import { splitSupplierReference } from "../../catalogue/text"

export type Lookup = { brand: string; code: string }
type Product = { name: string; description: string | null; brand: string | null }

/** Marques reconnues au début de la désignation quand le produit n’en a pas. */
const NAMED: [RegExp, string][] = [
  [/^aoc\b/i, "AOC"], [/^axtel\b/i, "Axtel"], [/^brother\b/i, "Brother"], [/^dell\b/i, "Dell"], [/^jabra\b/i, "Jabra"], [/^jbl\b/i, "JBL"],
  [/^lexar\b/i, "Lexar"], [/^lg\b/i, "LG"], [/^palit\b/i, "Palit"], [/^port design/i, "Port Designs"], [/^silicon power\b/i, "Silicon Power"],
  [/^spirit of gamer\b/i, "Spirit of Gamer"], [/^team\b/i, "Team Group"], [/^toshiba\b/i, "Toshiba"], [/^verbatim\b/i, "Verbatim"],
]
/** Le catalogue Icecat classe certaines gammes sous un autre nom. */
const ALIASES: Record<string, string[]> = { ARUBA: ["Aruba", "HPE"] }

/** Marques et références à essayer, de la plus sûre à la moins sûre. Vide si rien ne permet une recherche exacte. */
export function lookups(product: Product, override?: Partial<Lookup> | null): Lookup[] {
  const brand = override?.brand || product.brand || NAMED.find(([pattern]) => pattern.test(product.name.trim()))?.[1]
  if (!brand) return []
  const brands = ALIASES[brand.toUpperCase()] ?? [brand]
  if (override?.code) return brands.map(name => ({ brand: name, code: override.code!.trim() }))

  const reference = splitSupplierReference(product.description).reference?.split(/\s+\(/)[0].trim()
  if (!reference || reference.length < 3) return []
  const codes = [reference]
  // Canon : le distributeur ajoute deux lettres au code du fabricant (0000C000AA pour 0000C000).
  if (/^canon$/i.test(brand)) codes.push(reference.replace(/^(\d{4}[A-Z]\d{3})A[A-Z]$/, "$1"))
  // Dell : « DL- » et « -3Y » sont ajoutés par le distributeur.
  if (/^dell$/i.test(brand)) codes.push(reference.replace(/^DL-/i, "").replace(/-3Y$/i, ""))
  return brands.flatMap(name => [...new Set(codes)].map(code => ({ brand: name, code })))
}
