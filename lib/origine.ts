/**
 * Origine d’une visite : la campagne ou le site qui a amené le visiteur, et la première page consultée.
 * Aucun identifiant de clic ou de visiteur n’est gardé : gclid et fbclid disent seulement de quelle régie vient le clic.
 */
const LENGTHS = { source: 60, medium: 40, campaign: 100, term: 100, content: 100, referrer: 100, page: 160 }
export type Origin = Record<keyof typeof LENGTHS, string>

/** Ne garde que des textes courts et lisibles. Une origine illisible n’empêche jamais d’envoyer une demande. */
export function cleanOrigin(value: unknown): Origin | undefined {
  if (typeof value !== "object" || !value) return undefined
  const given = value as Record<string, unknown>
  return Object.fromEntries(Object.entries(LENGTHS).map(([key, max]) => [key,
    (typeof given[key] === "string" ? given[key] : "").slice(0, 400).replace(/[^\p{L}\p{N} ._+\-/|]/gu, " ").replace(/\s+/g, " ").trim().slice(0, max)])) as Origin
}

const CLICKS: [string, string, string][] = [["gclid", "google", "cpc"], ["gbraid", "google", "cpc"], ["wbraid", "google", "cpc"], ["msclkid", "bing", "cpc"], ["fbclid", "facebook", ""], ["li_fat_id", "linkedin", "cpc"]]

/** Origine lue dans l’adresse de la page et le site précédent. `null` si la visite n’apporte rien de nouveau. */
export function readOrigin(address: string, referrer: string): Origin | null {
  const url = new URL(address), query = url.searchParams
  let host = ""
  try { host = new URL(referrer).hostname.replace(/^www\./, "") } catch { /* pas de site précédent */ }
  const own = host === url.hostname.replace(/^www\./, "")
  const click = CLICKS.find(([key]) => query.has(key))
  const tagged = query.get("utm_source") || click
  if (own && !tagged) return null
  const value = (key: string) => query.get("utm_" + key) ?? ""
  return cleanOrigin({
    source: value("source").toLowerCase() || click?.[1] || "", medium: value("medium").toLowerCase() || click?.[2] || "",
    campaign: value("campaign"), term: value("term"), content: value("content"), referrer: own ? "" : host, page: url.pathname,
  }) ?? null
}

const PAID = /^(?:cpc|ppc|paid|paid[ _-]?social|ads?|display|cpm|paidsearch)$/
const SITES: [RegExp, string][] = [
  [/(?:^|\.)google\.|^google$/, "Google"], [/bing\.|^bing$/, "Bing"], [/yahoo|duckduckgo|ecosia|qwant/, "Autre moteur"],
  [/facebook|^fb$|(?:^|\.)fb\.|instagram|^ig$|^meta$|messenger/, "Meta"], [/linkedin|lnkd\.in/, "LinkedIn"], [/tiktok/, "TikTok"], [/youtube|youtu\.be/, "YouTube"],
  [/whatsapp|wa\.me/, "WhatsApp"], [/chatgpt|openai|perplexity|gemini|claude|copilot/, "Assistant IA"],
]

/** Canal lisible dans l’administration : « Google Ads », « Google, gratuit », « Meta »… */
export function channelOf(o: Origin | null | undefined): string {
  if (!o) return "Non connue"
  const paid = PAID.test(o.medium)
  if (/^e-?mail$|newsletter/.test(o.medium) || /newsletter/.test(o.source)) return "E-mail"
  const site = SITES.find(([pattern]) => pattern.test(o.source || o.referrer))?.[1]
  if (site === "Google") return paid ? "Google Ads" : "Google, gratuit"
  if (site === "Meta") return paid ? "Meta Ads" : "Facebook et Instagram"
  if (site) return site + (paid ? ", publicité" : "")
  if (o.source) return o.source.slice(0, 40)
  return o.referrer ? "Autre site" : "Accès direct"
}

export const originText = (o: Origin | null | undefined) => o ? "Origine : " + [channelOf(o), o.campaign && `campagne « ${o.campaign} »`,
  o.term && `mot-clé « ${o.term} »`, channelOf(o) === "Autre site" && o.referrer, o.page && "arrivée sur " + o.page].filter(Boolean).join(", ") : ""

// ---- Dans le navigateur -----------------------------------------------------

const KEY = "ekwip_origine"
/** Garde l’origine jusqu’à la fermeture de l’onglet. Une nouvelle campagne remplace la précédente. */
export function rememberOrigin() {
  try {
    const found = readOrigin(location.href, document.referrer)
    const known = sessionStorage.getItem(KEY)
    if (found && (!known || found.source)) sessionStorage.setItem(KEY, JSON.stringify(found))
  } catch { /* stockage refusé : la demande partira sans origine */ }
}
export function currentOrigin(): Origin | undefined {
  try { return cleanOrigin(JSON.parse(sessionStorage.getItem(KEY) ?? "null")) } catch { return undefined }
}
