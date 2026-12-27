/**
 * Faux serveur Icecat pour les essais : mêmes réponses que le vrai (constatées en décembre 2026), contenu inventé.
 * Seul ICECAT_TEST_URL, limité à cette machine, y mène.
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"
import type { AddressInfo } from "node:net"
import sharp from "sharp"

type Values = Record<number, [name: string, value: string]>
type Options = { id?: number; brand?: string; code?: string; category?: [id: number, name: string]; groups?: Record<number, [name: string, values: Values]>; images?: Record<string, unknown>[] }

export const image = (address: string, more: Record<string, unknown> = {}) => ({
  ID: 7000 + address.length, Pic: address, Pic500x500: address, No: "1", IsMain: "N", IsPrivate: "0", Type: "ProductImage",
  Size: "250000", PicWidth: "1600", PicHeight: "1200", Updated: "2026-01-02 03:04:05", ...more,
})

export const answer = ({ id = 1234567, brand = "Marque", code = "TEST-1", category = [151, "Laptops"], groups = {}, images = [] }: Options) => ({
  msg: "OK",
  data: {
    GeneralInfo: { IcecatId: id, Title: `${brand} ${code}`, Brand: brand, BrandPartCode: code, GTIN: [], Category: { CategoryID: String(category[0]), Name: { Value: category[1], Language: "FR" } } },
    Gallery: images,
    FeaturesGroups: Object.entries(groups).map(([groupId, [name, values]], index) => ({
      ID: index, SortNo: String(100 - index), FeatureGroup: { ID: groupId, Name: { Value: name, Language: "FR" } },
      Features: Object.entries(values).map(([featureId, [label, value]], position) => ({
        SortNo: String(1000 - position), Value: value, RawValue: value, PresentationValue: value, Feature: { ID: featureId, Name: { Value: label, Language: "FR" } },
      })),
    })),
  },
})

export const refusal = (status: number, code: number, message = "Message d’Icecat") => ({ status, body: { Code: status, StatusCode: code, Error: "Erreur", Message: message } })

export const LAPTOP = {
  1: ["Processeur", { 1013: ["Fabricant de processeur", "Intel"], 2196: ["Famille de processeur", "Intel® Core™ i5"], 47: ["Modèle de processeur", "i5-1334U"] }],
  3: ["Mémoire", { 11381: ["Mémoire interne", "16 Go"], 427: ["Type de mémoire interne", "DDR5-SDRAM"] }],
  47: ["Support de stockage", { 3318: ["Capacité totale de stockage", "512 Go"], 11441: ["Supports de stockage", "SSD"] }],
  5: ["Écran", { 944: ["Taille de l'écran", "39,6 cm (15.6\")"], 1585: ["Résolution de l'écran", "1920 x 1080 pixels"], 15285: ["Type de panneau", "IPS"], 7450: ["Taux de d'actualisation maximal", "60 Hz"], 4963: ["Écran tactile", "Non"] }],
  163: ["Graphique", { 9018: ["Modèle d'adaptateur graphique distinct", "Indisponible"], 9997: ["Carte graphique intégrée", "Oui"], 27905: ["Adaptateur de carte graphique distinct", "Non"] }],
  90: ["Logiciel", { 3233: ["Système d'exploitation installé", "Windows 11 Pro"], 48728: ["Garantie du fabricant", "3 ans sur site"] }],
  148: ["Design", { 1766: ["Couleur du produit", "Argent"], 9021: ["position de marché", "Professionnel"] }],
  67: ["Informations sur l'emballage", { 3808: ["Largeur du colis", "69 mm"] }],
} satisfies Options["groups"]

/** Photo d’essai : fond transparent en PNG, pour contrôler le passage sur fond blanc. */
export const picture = (width = 1600, height = 1200, color = "#3f77a8", format: "png" | "jpeg" = "png") => {
  const box = (w: number, h: number, x: number, y: number, fill: string) => `<rect x="${x * width}" y="${y * height}" width="${w * width}" height="${h * height}" rx="${width / 60}" fill="${fill}"/>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${box(0.6, 0.5, 0.2, 0.18, color)}${box(0.54, 0.42, 0.23, 0.21, "#dceaf6")}${box(0.74, 0.07, 0.13, 0.7, "#8fa3b5")}</svg>`
  return sharp(Buffer.from(svg))[format]().toBuffer()
}

type Reply = { status?: number; type?: string; body: unknown; headers?: Record<string, string>; delay?: number }
/** Démarre le serveur. `reply` reçoit chaque demande, dans l’ordre, et choisit la réponse. */
export async function startFakeIcecat(reply: (url: URL, request: IncomingMessage, origin: string) => Reply | Promise<Reply>, port = 0) {
  const calls: { path: string; at: number; headers: IncomingMessage["headers"] }[] = []
  const server = createServer(async (request: IncomingMessage, response: ServerResponse) => {
    const origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port
    const url = new URL(request.url ?? "/", origin)
    calls.push({ path: url.pathname + url.search, at: Date.now(), headers: request.headers })
    const { status = 200, type, body, headers = {}, delay = 0 } = await reply(url, request, origin)
    if (delay) await new Promise(resolve => setTimeout(resolve, delay))
    const bytes = Buffer.isBuffer(body) ? body : typeof body === "string" ? Buffer.from(body) : Buffer.from(JSON.stringify(body))
    response.writeHead(status, { "content-type": type ?? "application/json", "content-length": bytes.length, ...headers }).end(bytes)
  })
  await new Promise<void>(resolve => server.listen(port, "127.0.0.1", resolve))
  return { origin: "http://127.0.0.1:" + (server.address() as AddressInfo).port, calls, close: () => new Promise(resolve => { server.closeAllConnections(); server.close(resolve) }) }
}
