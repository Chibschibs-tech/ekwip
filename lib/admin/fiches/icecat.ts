import "server-only"
import type { Lookup } from "./references"

/**
 * Accès au catalogue Open Icecat, uniquement depuis le serveur.
 * Manuel : https://iceclog.com/manual-for-icecat-json-product-requests/
 */
export const VARIABLES = ["ICECAT_USERNAME", "ICECAT_API_TOKEN", "ICECAT_CONTENT_TOKEN"] as const
export const missingVariables = () => VARIABLES.filter(name => !process.env[name]?.trim())

const API = "https://live.icecat.biz"
const DIRECT = "https://live-origin.icecat.biz" // conseillé par Icecat quand la première adresse ne répond pas

/** Faux serveur Icecat des essais. Sans effet ailleurs que sur le poste qui l’héberge. */
function testServer() {
  try {
    const url = new URL(process.env.ICECAT_TEST_URL ?? "")
    return url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname) ? url.origin : null
  } catch { return null }
}

/** Seules les adresses https d’Icecat sont appelées, jamais une adresse libre lue dans une réponse. */
export function allowedAddress(value: unknown): URL | null {
  if (typeof value !== "string") return null
  let url: URL
  try { url = new URL(value) } catch { return null }
  if (url.origin === testServer()) return url
  return url.protocol === "https:" && !url.port && !url.username && !url.password && /^([a-z0-9-]+\.)?icecat\.biz$/.test(url.hostname) ? url : null
}

export class IcecatError extends Error {
  /** fatal : inutile de continuer avec les produits suivants. */
  constructor(message: string, readonly fatal = false) { super(message) }
}

const PAUSES = { api: 1000, image: 300 }
const next = { api: 0, image: 0 }
const wait = (ms: number, signal: AbortSignal) => new Promise<void>((resolve, reject) => {
  if (signal.aborted) return reject(new IcecatError("Délai dépassé"))
  const stop = () => { clearTimeout(timer); reject(new IcecatError("Délai dépassé")) }
  const timer = setTimeout(() => { signal.removeEventListener("abort", stop); resolve() }, ms)
  signal.addEventListener("abort", stop, { once: true })
})

async function readBytes(response: Response, max: number) {
  if (Number(response.headers.get("content-length") ?? 0) > max) throw new IcecatError("Réponse trop volumineuse")
  const reader = response.body?.getReader()
  const chunks: Uint8Array[] = []
  for (let size = 0; reader;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel()
      throw new IcecatError("Réponse trop volumineuse")
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks)
}

/** Une requête à la fois, avec une pause entre deux, trois essais au plus et une taille limitée. */
async function get(kind: "api" | "image", addresses: URL[], headers: Record<string, string>, limits: { bytes: number; ms: number }, signal: AbortSignal) {
  for (let attempt = 0; ; attempt++) {
    const now = Date.now()
    const start = Math.max(now, next[kind])
    next[kind] = start + PAUSES[kind]
    if (start > now) await wait(start - now, signal)
    let pause = 1000 * 3 ** attempt
    let problem: IcecatError
    try {
      const response = await fetch(addresses[Math.min(attempt, addresses.length - 1)], {
        headers, redirect: "manual", cache: "no-store", signal: AbortSignal.any([signal, AbortSignal.timeout(limits.ms)]),
      })
      if (response.status !== 429 && response.status < 500) return { response, body: await readBytes(response, limits.bytes) }
      await response.body?.cancel()
      pause = Math.max(pause, Math.min(30, Number(response.headers.get("retry-after")) || 0) * 1000)
      problem = new IcecatError(response.status === 429 ? "Icecat demande de ralentir" : `Icecat indisponible (${response.status})`, response.status === 429)
    } catch (error) {
      if (error instanceof IcecatError) throw error
      if (signal.aborted) throw new IcecatError("Délai dépassé")
problem = new IcecatError("Icecat ne répond pas")
    }
    if (attempt >= 2) throw problem
    await wait(pause, signal)
  }
}

export type Reason = "missing" | "unreleased" | "restricted" | "paid"
export type Answer = { found: true; data: Record<string, unknown> } | { found: false; reason: Reason }

/** Fiche d’un produit en français, par marque et référence du fabricant. */
export async function requestSheet({ brand, code }: Lookup, signal: AbortSignal): Promise<Answer> {
  const query = new URLSearchParams({ lang: "FR", shopname: process.env.ICECAT_USERNAME ?? "", Brand: brand, ProductCode: code })
  const test = testServer()
  const { response, body } = await get("api", (test ? [test] : [API, DIRECT]).map(origin => new URL("/api?" + query, origin)), {
    Accept: "application/json", "api-token": process.env.ICECAT_API_TOKEN ?? "", "content-token": process.env.ICECAT_CONTENT_TOKEN ?? "",
  }, { bytes: 8 * 1024 * 1024, ms: 12_000 }, signal)

  let answer: Record<string, any>
  try { answer = JSON.parse(body.toString("utf8")) } catch { throw new IcecatError(`Réponse illisible d’Icecat (${response.status})`) }
  if (answer?.msg === "OK" && answer.data && typeof answer.data === "object") return { found: true, data: answer.data }
  switch (Number(answer?.StatusCode)) {
    case 1: case 3: case 5: case 7: case 18: case 19:
      throw new IcecatError("Icecat refuse vos accès. Vérifiez ICECAT_USERNAME, ICECAT_API_TOKEN et ICECAT_CONTENT_TOKEN dans votre compte Icecat.", true)
    case 9: case 12: return { found: false, reason: "paid" }
    case 14: return { found: false, reason: "restricted" }
    case 15: return { found: false, reason: "unreleased" }
  }
  if (response.status === 404 || response.status === 400) return { found: false, reason: "missing" }
  if (response.status === 401 || response.status === 403) throw new IcecatError("Icecat refuse l’accès à ce serveur.", true)
  throw new IcecatError(`Réponse inattendue d’Icecat (${response.status})`)
}

export const MAX_IMAGE = 15 * 1024 * 1024
export async function requestImage(address: string, signal: AbortSignal): Promise<Buffer> {
  let url = allowedAddress(address)
  for (let hop = 0; hop < 3; hop++) {
    if (!url) throw new IcecatError("Adresse d’image refusée")
    const { response, body } = await get("image", [url], { Accept: "image/jpeg,image/png,image/webp" }, { bytes: MAX_IMAGE, ms: 20_000 }, signal)
    if (response.status >= 300 && response.status < 400) {
      try { url = allowedAddress(new URL(response.headers.get("location") ?? "", url).href) } catch { url = null }
      continue
    }
    if (response.status !== 200) throw new IcecatError(`Image absente (${response.status})`)
    if (!/^image\/(jpeg|jpg|png|webp)\b/i.test(response.headers.get("content-type") ?? "")) throw new IcecatError("Ce fichier n’est pas une image")
    return body
  }
  throw new IcecatError("Adresse d’image refusée")
}
