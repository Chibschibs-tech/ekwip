import assert from "node:assert/strict"
import { before, test } from "node:test"
import NAMES from "../data/noms.json"
import { contact } from "../lib/demandes"
import { findRange, RANGES } from "../lib/catalogue/gammes"
import { guideOf } from "../lib/catalogue/guides"
import { messages } from "../lib/mail"
import { GA_ID, measuring, META_ID, readConsent } from "../lib/mesure"
import { channelOf, cleanOrigin, originText, readOrigin } from "../lib/origine"

const from = (query: string, referrer = "") => readOrigin("https://ekwip.ma/boutique/onduleurs" + query, referrer)

test("Origine : la campagne ou le site précédent donne un canal lisible", () => {
  assert.equal(channelOf(from("?utm_source=google&utm_medium=cpc&utm_campaign=onduleurs")), "Google Ads")
  assert.equal(channelOf(from("?gclid=abc123")), "Google Ads")
  assert.equal(channelOf(from("", "https://www.google.co.ma/")), "Google, gratuit")
  assert.equal(channelOf(from("?utm_source=facebook&utm_medium=paid_social")), "Meta Ads")
  assert.equal(channelOf(from("?fbclid=xyz", "https://l.facebook.com/")), "Facebook et Instagram")
  assert.equal(channelOf(from("", "https://chatgpt.com/")), "Assistant IA")
  assert.equal(channelOf(from("?utm_source=newsletter&utm_medium=email")), "E-mail")
  assert.equal(channelOf(from("", "https://annuaire.example/")), "Autre site")
  assert.equal(channelOf(from("")), "Accès direct")
  assert.equal(channelOf(undefined), "Non connue")
})

test("Origine : une page suivante n’efface pas la première, une nouvelle campagne la remplace", () => {
  assert.equal(from("", "https://www.ekwip.ma/boutique"), null)
  assert.equal(from("?utm_source=linkedin", "https://ekwip.ma/")?.source, "linkedin")
})

test("Origine : aucun identifiant de clic n’est gardé et le texte reste inoffensif", () => {
  const found = from("?gclid=SECRET123&utm_campaign=" + encodeURIComponent("<script>alert(1)</script>".repeat(20)))!
  assert.doesNotMatch(JSON.stringify(found), /SECRET123|[<>]/)
  assert.ok(found.campaign.length <= 100)
  for (const value of [null, 12, "x", []]) assert.ok(!cleanOrigin(value) || cleanOrigin(value)!.source === "")
  assert.deepEqual(Object.keys(cleanOrigin({ source: "a", autre: "b" })!), ["source", "medium", "campaign", "term", "content", "referrer", "page"])
})

test("Origine : elle suit la demande jusqu’à l’équipe, jamais jusqu’au client, et ne bloque rien", () => {
  const base = { name: "Client Test", email: "client@example.com", message: "Dix portables pour Rabat" }
  assert.equal(contact.safeParse({ ...base, origine: "illisible" }).success, true)
  assert.equal(contact.safeParse(base).success, true)
  const demande = contact.parse({ ...base, origine: from("?utm_source=google&utm_medium=cpc&utm_campaign=portables") })
  const mail = messages(demande, "EK-1")
  assert.match(mail.notification.text, /Origine : Google Ads, campagne « portables », arrivée sur \/boutique\/onduleurs/)
  assert.doesNotMatch(mail.receipt.text, /Origine/)
  assert.equal(originText(undefined), "")
})

test("Cookies : aucun outil sans identifiant, et un choix valable six mois", () => {
  assert.deepEqual([GA_ID, META_ID, measuring], [null, null, false])
  const now = Date.UTC(2027, 0, 1), day = 24 * 3600 * 1000
  const saved = (age: number) => JSON.stringify({ mesure: true, publicite: false, le: now - age * day })
  assert.deepEqual(readConsent(saved(10), now), { mesure: true, publicite: false })
  for (const text of [saved(181), saved(-3), null, "{", "{}", '{"mesure":true}']) assert.equal(readConsent(text, now), null)
})

test("Gammes : chaque page trouve ses produits et rien d’autre", () => {
  const names = Object.values(NAMES as Record<string, string>)
  assert.equal(new Set(RANGES.map(range => range.slug)).size, RANGES.length)
  for (const range of RANGES) {
    const found = names.filter(name => range.match.test(name))
    assert.ok(found.length >= 3, range.slug + " " + found.length)
    assert.ok(range.title.length <= 56, range.title)
    assert.equal(findRange(range.slug), range)
    assert.ok(guideOf(range.category), range.category)
  }
  assert.ok(!names.filter(name => findRange("casque-jabra")!.match.test(name)).some(name => /Coussinets/.test(name)))
  assert.equal(guideOf("constructor"), undefined)
})

test("Clics : un autre site ou un genre inconnu ne compte rien", async () => {
  const { POST } = await import("../app/api/mesure/route")
  const call = (body: string, headers: Record<string, string>) => POST(new Request("https://ekwip.ma/api/mesure", { method: "POST", body, headers: { host: "ekwip.ma", "content-type": "application/json", ...headers } }))
  assert.equal((await call('{"genre":"whatsapp"}', { origin: "https://exemple.com" })).status, 403)
  assert.equal((await call('{"genre":"autre"}', { origin: "https://ekwip.ma" })).status, 400)
  assert.equal((await call(JSON.stringify({ genre: "whatsapp", origine: { campaign: "x".repeat(5000) } }), { origin: "https://ekwip.ma" })).status, 413)
})

// ---- Avec une vraie base ----------------------------------------------------

const url = process.env.TEST_DATABASE_URL
const local = url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname)
before(() => { if (local) process.env.DATABASE_URL = url })

test("Origine en base : tables créées au premier besoin, demande et clics comptés, suppression comprise", { skip: local ? false : "TEST_DATABASE_URL absente ou non locale" }, async () => {
  const { sql } = await import("../lib/db")
  const { submit } = await import("../lib/submissions")
  const { countClick, originReport } = await import("../lib/origine-base")
  const { deleteRequest, listRequests, updateRequest } = await import("../lib/admin/sales")
  await sql`DROP TABLE IF EXISTS lead_sources`
  await sql`DROP TABLE IF EXISTS contact_clicks`
  await originReport() // sans les tables, le tableau de bord s’affiche quand même

  const campaign = "essai " + crypto.randomUUID().slice(0, 8)
  const origine = from("?utm_source=google&utm_medium=cpc&utm_campaign=" + encodeURIComponent(campaign))!
  const email = `origine-${crypto.randomUUID()}@example.com`
  const body = { name: "Client Test", email, message: "Dix portables pour Rabat", topic: "achat", token: crypto.randomUUID(), origine }
  const sent = await submit("contact", body, undefined, async () => "accepted")
  assert.equal(sent.status, 201)
  // Même envoi depuis une autre page : toujours une seule demande.
  assert.equal((await submit("contact", { ...body, origine: undefined }, undefined, async () => "accepted")).status, 200)
  const id = (sent.body as { id: string }).id
  assert.equal((await listRequests()).find(item => item.id === id)?.origin?.campaign, campaign)
  await updateRequest(id, "accepted")
  for (let i = 0; i < 3; i++) await countClick("whatsapp", origine)
  await countClick("telephone", undefined)

  const report = await originReport()
  assert.deepEqual(report.find(line => line.campaign === campaign), { channel: "Google Ads", campaign, requests: 1, won: 1, orders: 0, amount: 0, whatsapp: 3, telephone: 0 })
  assert.ok(report.some(line => line.channel === "Non connue" && line.telephone >= 1))
  await deleteRequest(id)
  assert.equal((await sql`SELECT 1 FROM lead_sources WHERE ref_id = ${id}`).length, 0)
})
