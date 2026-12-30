/**
 * Mesure d’audience et publicité. Rien n’est chargé tant que les identifiants ne sont pas dans les variables Vercel,
 * puis tant que le visiteur n’a pas accepté. Délibération CNDP D-939-2025 : choix et cookies gardés six mois au plus.
 */
import { currentOrigin } from "./origine"

const known = (value: string | undefined, pattern: RegExp) => (value && pattern.test(value.trim()) ? value.trim() : null)
export const GA_ID = known(process.env.NEXT_PUBLIC_GA_ID, /^G-[A-Z0-9]{4,20}$/)
export const META_ID = known(process.env.NEXT_PUBLIC_META_PIXEL_ID, /^\d{8,20}$/)
export const measuring = Boolean(GA_ID || META_ID)

export type Consent = { mesure: boolean; publicite: boolean }
const KEY = "ekwip_cookies", SIX_MONTHS = 180 * 24 * 3600

/** Choix encore valable du visiteur, ou null s’il faut le lui demander. */
export function readConsent(text: string | null, now = Date.now()): Consent | null {
  try {
    const saved = JSON.parse(text ?? "null") as (Consent & { le: number }) | null
    return saved && typeof saved.le === "number" && now - saved.le < SIX_MONTHS * 1000 && saved.le <= now + 60_000
      ? { mesure: saved.mesure === true, publicite: saved.publicite === true } : null
  } catch { return null }
}
export function savedConsent() { try { return readConsent(localStorage.getItem(KEY)) } catch { return null } }
export function saveConsent(consent: Consent) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...consent, le: Date.now() })) } catch { /* le choix vaut pour cette page */ }
}

type Tag = ((...args: unknown[]) => void) & { callMethod?: (...args: unknown[]) => void; queue: unknown[]; loaded?: boolean; version?: string; push?: unknown }
declare global { interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; fbq?: Tag; _fbq?: Tag } }

const script = (src: string) => {
  const tag = document.createElement("script")
  tag.async = true
  tag.src = src
  document.head.append(tag)
}

/** Charge seulement ce que le visiteur a accepté. Sans effet au deuxième appel. */
export function loadTags({ mesure, publicite }: Consent) {
  if (GA_ID && mesure && !window.gtag) {
    window.dataLayer = []
    // gtag lit l’objet « arguments » : une fonction fléchée ne conviendrait pas.
    window.gtag = function () { window.dataLayer!.push(arguments) } // eslint-disable-line prefer-rest-params
    const ads = publicite ? "granted" : "denied"
    window.gtag("consent", "default", { analytics_storage: "granted", ad_storage: ads, ad_user_data: ads, ad_personalization: ads })
    window.gtag("js", new Date())
    window.gtag("config", GA_ID, { cookie_expires: SIX_MONTHS, allow_google_signals: publicite })
    script("https://www.googletagmanager.com/gtag/js?id=" + GA_ID)
  }
  if (META_ID && publicite && !window.fbq) {
    const fbq: Tag = Object.assign((...args: unknown[]) => { if (fbq.callMethod) fbq.callMethod(...args); else fbq.queue.push(args) }, { queue: [] as unknown[], loaded: true, version: "2.0" })
    fbq.push = fbq
    window.fbq = window._fbq = fbq
    // Pas de relevé automatique des boutons et des formulaires : seuls les événements ci-dessous partent.
    fbq("set", "autoConfig", false, META_ID)
    fbq("init", META_ID)
    fbq("track", "PageView")
    script("https://connect.facebook.net/en_US/fbevents.js")
  }
}

/** Efface les cookies déposés par les outils retirés. */
export function clearTagCookies() {
  const parent = "." + location.hostname.replace(/^www\./, "")
  for (const name of document.cookie.split(";").map(part => part.split("=")[0].trim()).filter(name => /^_(?:ga|gid|gat|gcl|fbp|fbc)/.test(name))) {
    for (const domain of ["", `; domain=${location.hostname}`, `; domain=${parent}`]) document.cookie = `${name}=; max-age=0; path=/${domain}`
  }
}

type Item = { id: string; name: string; price: number; quantity?: number }
type Event =
  | { type: "demande"; sujet: string } | { type: "commande"; id: string; value: number; items: Item[] }
  | { type: "whatsapp" | "telephone" | "email" } | { type: "produit" | "panier"; item: Item }

/** Envoie un événement aux outils acceptés par le visiteur. Jamais de nom, d’e-mail ni de téléphone. */
export function track(event: Event) {
  if (typeof window === "undefined") return
  const google = (name: string, details: object = {}) => window.gtag?.("event", name, details)
  const meta = (name: string, details: object = {}) => window.fbq?.("track", name, details)
  const items = (list: Item[]) => list.map(({ id, name, price, quantity = 1 }) => ({ item_id: id, item_name: name, price, quantity }))
  const contents = (list: Item[]) => ({ content_type: "product", content_ids: list.map(item => item.id), currency: "MAD" })
  switch (event.type) {
    case "demande": google("generate_lead", { sujet: event.sujet }); meta("Lead", { content_category: event.sujet }); return
    case "commande":
      google("purchase", { transaction_id: event.id, value: event.value, currency: "MAD", items: items(event.items) })
      meta("Purchase", { ...contents(event.items), value: event.value }); return
    case "produit": case "panier": {
      const value = event.item.price * (event.item.quantity ?? 1)
      google(event.type === "produit" ? "view_item" : "add_to_cart", { currency: "MAD", value, items: items([event.item]) })
      meta(event.type === "produit" ? "ViewContent" : "AddToCart", { ...contents([event.item]), value }); return
    }
    default: google("contact_" + event.type); meta("Contact", { content_category: event.type })
  }
}

/** Compte le clic chez Ekwip, sans cookie ni identifiant : il reste compté si le visiteur refuse les outils ci-dessus. */
export function countClick(genre: "whatsapp" | "telephone") {
  try { navigator.sendBeacon("/api/mesure", new Blob([JSON.stringify({ genre, origine: currentOrigin() })], { type: "application/json" })) } catch { /* sans conséquence pour le visiteur */ }
}
