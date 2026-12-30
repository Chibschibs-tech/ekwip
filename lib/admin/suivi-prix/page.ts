/**
 * Lecture d’une page de la boutique publique de Joutech : référence, prix TTC affiché et disponibilité.
 * Rien d’autre n’est repris : ni photo, ni texte.
 */
export const JOUTECH = "https://joutech.ma"
/** Les adresses avec paramètres sont fermées aux robots par Joutech : seules les pages de liste sont lues. */
export const pageAddress = (page: number) => JOUTECH + (page > 1 ? `/shop/page/${page}/` : "/shop/")

export type Offer = { id: string; reference: string; codes: string[]; name: string; url: string; price: number | null; inStock: boolean }

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0" }
const decode = (value: string) => value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
  if (code[0] !== "#") return ENTITIES[code.toLowerCase()] ?? whole
  const point = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : Number(code.slice(1))
  return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : whole
})
export const textOf = (html: string) => decode(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim()

/** « 1.290 », « 1.290,50 » ou « 106 » : le point sépare les milliers, la virgule les centimes. */
export function readAmount(value: string): number | null {
  const found = value.replace(/[\s\u00a0\u202f]/g, "").match(/^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/)
  if (!found) return null
  const amount = Number(found[1].replaceAll(".", "") + "." + (found[2] ?? "0"))
  return amount > 0 ? amount : null
}

/** Références citées entre parenthèses dans un nom. */
export const codesOf = (name: string) => [...name.matchAll(/\(([^()]{4,60})\)/g)].map(match => match[1].trim())

/** Prix à payer. En promotion, le prix barré est ignoré. Une fourchette de prix ne donne aucun prix. */
function readPrice(card: string): number | null {
  const start = card.search(/<span[^>]*class="price"/)
  if (start < 0) return null
  // Le prix s’arrête à la description courte ou au bouton, qui peuvent contenir d’autres montants.
  return paidPrice(card.slice(start).split(/<div\b/)[0])
}

/** Prix réellement payé dans le code d’affichage de WooCommerce. */
export function paidPrice(block: string): number | null {
  const paid = block.match(/<ins\b[\s\S]*?<\/ins>/)?.[0] ?? block.replace(/<del\b[\s\S]*?<\/del>/g, "")
  const amounts = [...paid.matchAll(/class="woocommerce-Price-amount[^"]*"[^>]*>([\s\S]*?)<\/bdi>/g)].map(match => readAmount(textOf(match[1])))
  return amounts.length === 1 ? amounts[0] : null
}

export function readPage(html: string): { offers: Offer[]; lastPage: number } {
  const starts = [...html.matchAll(/<div\b(?=[^>]*\bclass="[^"]*\bproduct type-product\b)(?=[^>]*\bdata-id="(\d+)")[^>]*>/g)]
  const offers = starts.flatMap((start, index): Offer[] => {
    const card = html.slice(start.index, starts[index + 1]?.index ?? html.length)
    const title = card.match(/class="[^"]*\bwd-entities-title\b[^"]*"[^>]*>\s*<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/)
    if (!title) return []
    const address = URL.canParse(decode(title[1]), JOUTECH) ? new URL(decode(title[1]), JOUTECH) : null
    if (address?.hostname !== "joutech.ma") return []
    const name = textOf(title[2])
    return [{
      id: start[1], name: name.slice(0, 300), url: JOUTECH + address.pathname,
      reference: decode(card.match(/\bdata-product_sku="([^"]*)"/)?.[1] ?? "").trim().slice(0, 120),
      codes: codesOf(name),
      price: readPrice(card), inStock: /\binstock\b/.test(start[0]),
    }]
  })
  const pages = [...html.matchAll(/\/shop\/page\/(\d{1,5})\//g)].map(match => Number(match[1]))
  return { offers, lastPage: Math.max(1, ...pages) }
}

/** Règles de robots.txt pour tous les robots. Si Joutech ferme ses pages de liste, la lecture s’arrête. */
export function allowedByRobots(robots: string, path: string): boolean {
  const rules: { allow: boolean; path: string }[] = []
  let concerned = false, inAgents = false
  for (const line of robots.split(/\r?\n/)) {
    const [, field, value] = line.replace(/#.*/, "").match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i) ?? []
    if (!field) continue
    if (/^user-agent$/i.test(field)) {
      concerned = (inAgents && concerned) || value === "*"
      inAgents = true
      continue
    }
    inAgents = false
    if (concerned && value && /^(dis)?allow$/i.test(field)) rules.push({ allow: /^allow$/i.test(field), path: value })
  }
  const matching = rules.filter(rule => new RegExp("^" + rule.path.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replaceAll("*", ".*").replace(/\$(?!$)/g, "\\$")).test(path))
  // La règle la plus précise l’emporte ; à égalité, « Allow ».
  matching.sort((a, b) => b.path.length - a.path.length || Number(b.allow) - Number(a.allow))
  return matching[0]?.allow ?? true
}
