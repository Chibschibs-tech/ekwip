import "server-only"
import { createHmac, timingSafeEqual } from "node:crypto"
import { codesOf, JOUTECH, paidPrice, readAmount, textOf, type Offer } from "./page"
import { keysOf, prepareTables, removeOffer, saveOffers, watchedProducts } from "./store"

/**
 * Modifications envoyées par la boutique WooCommerce de Joutech (Réglages > Avancé > Webhooks).
 * La clé est calculée à partir du secret du site : rien à enregistrer, et seule l’administration l’affiche.
 */
export function pushKey(): string | null {
  const secret = process.env.SESSION_SECRET?.trim()
  return secret ? createHmac("sha256", secret).update("ekwip/flux-joutech/v1").digest("hex") : null
}

export function isSigned(body: string, signature: string | null): boolean {
  const key = pushKey()
  if (!key || !signature) return false
  const expected = createHmac("sha256", key).update(body, "utf8").digest(), given = Buffer.from(signature, "base64")
  return given.length === expected.length && timingSafeEqual(given, expected)
}

const text = (value: unknown, max: number) => (typeof value === "string" || typeof value === "number" ? String(value).trim().slice(0, max) : "")

/** Ne garde que la référence, le prix payé et la disponibilité. */
export function readPush(body: string): { offer: Offer; published: boolean } | null {
  let value: Record<string, unknown>
  try { value = JSON.parse(body) } catch { return null }
  const id = text(value?.id, 30)
  if (!/^\d+$/.test(id)) return null
  const name = textOf(text(value.name, 600)), address = text(value.permalink, 500)
  const url = URL.canParse(address) && new URL(address).hostname === "joutech.ma" ? JOUTECH + new URL(address).pathname : JOUTECH + "/"
  // Le prix affiché est TTC, comme sur la page. À défaut, le prix enregistré.
  const shown = text(value.price_html, 5000)
  const price = shown ? paidPrice(shown) : readAmount(text(value.price, 30).replace(".", ","))
  return {
    published: value.status === undefined || value.status === "publish",
    offer: { id, name: name.slice(0, 300), url, reference: text(value.sku, 120), codes: codesOf(name), price, inStock: value.stock_status === "instock" },
  }
}

export async function receive(topic: string, body: string): Promise<boolean> {
  const push = readPush(body)
  if (!push) return false
  await prepareTables()
  if (topic === "product.deleted" || !push.published) await removeOffer(push.offer.id)
  else await saveOffers([push.offer], keysOf(await watchedProducts()), true)
  return true
}
