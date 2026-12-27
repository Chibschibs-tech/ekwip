/** Lecture prudente d’une fiche Icecat : tout champ peut manquer, et aucun texte n’est repris sans nettoyage. */

export type Feature = { id: number; name: string; value: string; raw: string }
export type FeatureGroup = { id: number; name: string; features: Feature[] }
export type RemoteImage = { id: string; address: string; fallback: string | null; updated: string | null }
export type Sheet = {
  id: string; title: string; brand: string; codes: string[]
  category: { id: number; name: string }
  images: RemoteImage[]
  groups: FeatureGroup[]
}

type Loose = Record<string, any>
const list = (value: unknown): Loose[] => (Array.isArray(value) ? value.filter(item => item && typeof item === "object") : [])
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", eacute: "é", egrave: "è", agrave: "à", deg: "°", reg: "®", trade: "™" }

/** Texte simple, sans balise ni caractère de contrôle, coupé à la longueur voulue. */
export function plain(value: unknown, max = 200): string {
  if (typeof value !== "string" && typeof value !== "number") return ""
  return String(value).slice(0, 5000)
    .replace(/&([a-z]+);/gi, (all, name: string) => ENTITIES[name.toLowerCase()] ?? all)
    .replace(/&#(\d{1,6});/g, (_, code: string) => (Number(code) >= 32 && Number(code) < 0x10ffff ? String.fromCodePoint(Number(code)) : " "))
    .replace(/<br\s*\/?>/gi, ", ").replace(/<(script|style)[\s\S]*?(<\/\1>|$)/gi, " ").replace(/<\/?[a-z!][^>]*(>|$)/gi, " ")
    .replace(/[\r\n]+/g, ", ").replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\ufeff]/g, " ")
    .replace(/[\s,]*,[\s,]*/g, separator => (separator === "," ? "," : ", ")).replace(/\s+/g, " ").replace(/^[\s,]+|[\s,]+$/g, "")
    .replace(/(\p{L})'(?=\p{L})/gu, "$1’").slice(0, max).trim()
}

/** Une vue seule du produit d’abord ; les mises en situation et les images légendées ensuite. */
const rank = (image: Loose) => (/lifestyle|annotated|other/i.test(String(image.Type)) ? 1 : 0)
const MAX_SIDE = 12_000

export function readImages(gallery: unknown): RemoteImage[] {
  const seen = new Set<string>()
  return list(gallery)
    // Sans photo, Icecat renvoie le logo de la marque, avec le numéro 999. Ce n’est pas une photo du produit.
    .filter(item => !/logo/i.test(String(item.Type)) && Number(item.No) !== 999 && !Number(item.IsPrivate) && !/\/img\/(brand|feature_logo)/i.test(String(item.Pic)))
    .sort((a, b) => rank(a) - rank(b) || Number(b.IsMain === "Y") - Number(a.IsMain === "Y") || (Number(a.No) || 99) - (Number(b.No) || 99))
    .flatMap(item => {
      const address = typeof item.Pic === "string" ? item.Pic : ""
      const medium = typeof item.Pic500x500 === "string" && item.Pic500x500 ? item.Pic500x500 : null
      const oversized = Number(item.Size) > 14_000_000 || Number(item.PicWidth) > MAX_SIDE || Number(item.PicHeight) > MAX_SIDE
      const chosen = (oversized || !address) && medium ? medium : address
      const key = chosen.split("?")[0]
      if (!chosen || seen.has(key)) return []
      seen.add(key)
      return [{ id: plain(item.ID, 50), address: chosen, fallback: chosen === medium ? null : medium, updated: plain(item.Updated, 30) || null }]
    })
}

export function readSheet(data: unknown): Sheet | null {
  const root = (data && typeof data === "object" ? data : {}) as Loose
  const info: Loose = root.GeneralInfo && typeof root.GeneralInfo === "object" ? root.GeneralInfo : {}
  const id = plain(info.IcecatId, 50)
  if (!id) return null
  const groups = list(root.FeaturesGroups).map(group => ({
    id: Number(group.FeatureGroup?.ID) || 0,
    name: plain(group.FeatureGroup?.Name?.Value, 80),
    order: Number(group.SortNo) || 0,
    features: list(group.Features).map(item => ({
      id: Number(item.Feature?.ID) || 0,
      name: plain(item.Feature?.Name?.Value, 120),
      value: plain(item.PresentationValue ?? item.LocalValue ?? item.Value, 300),
      raw: plain(item.RawValue ?? item.Value, 300),
      order: Number(item.SortNo) || 0,
    })).filter(item => item.name && item.value).sort((a, b) => b.order - a.order).map(({ order: _, ...item }) => item),
  })).filter(group => group.features.length).sort((a, b) => b.order - a.order).map(({ order: _, ...group }) => group)
  return {
    id, title: plain(info.Title ?? info.ProductName, 200), brand: plain(info.Brand, 100),
    codes: [info.BrandPartCode, ...(Array.isArray(info.GTIN) ? info.GTIN : [])].map(code => plain(code, 60)).filter(Boolean),
    category: { id: Number(info.Category?.CategoryID) || 0, name: plain(info.Category?.Name?.Value, 100) },
    images: readImages(root.Gallery), groups,
  }
}
