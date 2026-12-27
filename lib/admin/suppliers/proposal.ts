import { slugify } from "../schemas"

export type Named = { id: string; name: string; slug: string }
export type Place = { supplier: string; sheet: string; section: string | null; family: string | null; brand: string | null; designation: string }

/** Premiers mots de la désignation : un sac rangé dans la feuille « PC Portables » reste un accessoire. */
const BY_NAME: [RegExp, string][] = [
  [/\b(toner|cartouche|bouteille|encre|ink|imprimante|scanner|multifonction|deskjet|officejet|laserjet|ecotank|pixma|workforce)\b/, "imprimantes"],
  [/\b(sac|sacoche|bag|backpack|sleeve|housse|support|mouse|souris|clavier|keyboard|cable|chargeur|adaptateur|dock|hub|webcam|casque|headset)\b/, "accessoires"],
  [/\b(moniteur|monitor|ecran)\b/, "ecrans-moniteurs"],
  [/\b(poweredge|proliant|thinksystem|serveur)\b/, "serveurs"],
  [/\b(onduleur|ups)\b/, "onduleurs"],
  [/\b(switch|routeur|router|access point|point d acces|repeteur)\b/, "reseau"],
  [/\b(thinkcentre|optiplex|prodesk|elitedesk|proone|aio|tower|imac|all in one|vostro 3\d{3} (mt|sff))\b/, "ordinateurs-de-bureau"],
  [/\b(laptop|notebook|portable|thinkpad|ideapad|latitude|probook|elitebook|vivobook|zenbook|expertbook|macbook|zbook|victus)\b/, "ordinateurs-portables"],
]
const BY_PLACE: [RegExp, string][] = [
  [/ecran|moniteur|monitor/, "ecrans-moniteurs"],
  [/portable|notebook|laptop|macbook/, "ordinateurs-portables"],
  [/pc bureau|desktop|tout en un|all in one|station de travail|workstation|\bimac\b|mac mini/, "ordinateurs-de-bureau"],
  [/serveur|server|poweredge|proliant/, "serveurs"],
  [/impression|imprimante|toner|scanner|consommable|cartouche/, "imprimantes"],
  [/onduleur|\bups\b/, "onduleurs"],
  [/reseau|switch|routeur|wi ?fi|\bpts?\b/, "reseau"],
  [/stockage|disque|\bssd\b|\bnas\b|cle usb/, "stockage"],
  [/logiciel|licence|antivirus|software/, "logiciels"],
  [/smartphone|telephone/, "smartphones"],
  [/camera|surveillance|\btv\b|televiseur|projecteur|tablette|multimedia/, "multimedia"],
  [/access|clavier|souris|casque/, "accessoires"],
]
const plain = (...texts: (string | null)[]) => slugify(texts.filter(Boolean).join(" ").slice(0, 400)).replaceAll("-", " ")

/**
 * Catégorie et marque proposées pour un nouveau produit. D’abord ce que la boutique fait déjà pour les produits de la
 * même feuille, puis l’intitulé de la feuille. Sans indice, rien n’est proposé.
 */
export function proposer(categories: Named[], brands: Named[], known: (Place & { categoryId: string | null; brandId: string | null })[]) {
  const bySlug = new Map(categories.map(category => [category.slug, category.id]))
  const votes = new Map<string, Map<string, number>>()
  const vote = (key: string, value: string | null) => {
    if (!value) return
    const box = votes.get(key) ?? votes.set(key, new Map()).get(key)!
    box.set(value, (box.get(value) ?? 0) + 1)
  }
  const boxes = (place: Place) => [[place.supplier, place.sheet, place.section].join("|"), [place.supplier, place.sheet].join("|")]
  for (const item of known) for (const box of boxes(item)) { vote("c|" + box, item.categoryId); vote("b|" + box, item.brandId) }
  const majority = (keys: string[]) => {
    for (const key of keys) {
      const list = [...(votes.get(key) ?? [])].sort((a, b) => b[1] - a[1]), total = list.reduce((sum, [, count]) => sum + count, 0)
      if (total >= 3 && list[0][1] / total >= 0.7) return list[0][0]
    }
    return null
  }
  const names = brands.map(brand => ({ id: brand.id, name: plain(brand.name) })).filter(brand => brand.name).sort((a, b) => b.name.length - a.name.length)
  const named = (text: string) => names.find(brand => (" " + text + " ").includes(" " + brand.name + " "))?.id ?? null

  return (place: Place) => {
    const start = plain(place.designation.slice(0, 45)), around = plain(place.sheet, place.family, place.section)
    const find = (rules: [RegExp, string][], text: string) => bySlug.get(rules.find(([pattern, slug]) => bySlug.has(slug) && pattern.test(text))?.[1] ?? "") ?? null
    return {
      categoryId: find(BY_NAME, start) ?? majority(boxes(place).map(box => "c|" + box)) ?? find(BY_PLACE, around),
      brandId: named(plain(place.brand)) ?? named(start) ?? named(around) ?? majority(boxes(place).map(box => "b|" + box)),
    }
  }
}
