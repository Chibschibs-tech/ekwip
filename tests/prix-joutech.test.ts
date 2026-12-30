import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import { before, beforeEach, test } from "node:test"
import { compare, isWaiting, matchOffers, stockWaiting, withoutVat, type StoredOffer, type WatchedProduct } from "../lib/admin/suivi-prix/compare"
import { allowedByRobots, pageAddress, readAmount, readPage } from "../lib/admin/suivi-prix/page"
import { isSigned, pushKey, readPush } from "../lib/admin/suivi-prix/push"
import { withVat } from "../lib/commerce"
import type { Mail } from "../lib/mail"
import { fakeJoutech, fakePage, fakeRobots, type Fake } from "./exemples-joutech"

test("Montants : point des milliers, virgule des centimes", () => {
  assert.deepEqual(["1.290", "106", "1.290,50", "12.990\u00a0DH", "1 290", "0", "", "Sur devis"].map(readAmount), [1290, 106, 1290.5, 12990, 1290, null, null, null])
})

test("Page : référence, prix payé et stock, sans se tromper de montant", () => {
  const { offers, lastPage } = readPage(fakePage([
    { id: 1, name: "Souris d&rsquo;essai &#8211; Gris &amp; bleu (AB-100)", sku: "AB-100", price: "106" },
    { id: 2, name: "Écran en promotion", sku: "CD-200", price: "1.990", was: "2.490" },
    { id: 3, name: "Disque, plusieurs tailles", sku: "EF-300", price: "500", to: "900" },
    { id: 4, name: "Serveur sur demande (GH-400)", stock: false },
  ], 1, 334))
  assert.equal(lastPage, 334)
  assert.deepEqual(offers.map(offer => [offer.id, offer.reference, offer.price, offer.inStock]), [["1", "AB-100", 106, true], ["2", "CD-200", 1990, true], ["3", "EF-300", null, true], ["4", "", null, false]])
  assert.match(offers[0].name, /– Gris & bleu \(AB-100\)$/)
  assert.deepEqual([offers[0].url, offers[3].codes], ["https://joutech.ma/produit-1/", ["GH-400"]])
  assert.deepEqual(readPage("<html><title>Just a moment...</title></html>"), { offers: [], lastPage: 1 })
})

test("Adresses lues : aucune avec paramètre, et seulement si robots.txt le permet", () => {
  assert.deepEqual([pageAddress(1), pageAddress(2)], ["https://joutech.ma/shop/", "https://joutech.ma/shop/page/2/"])
  assert.equal(allowedByRobots(fakeRobots, "/shop/page/2/"), true)
  assert.equal(allowedByRobots(fakeRobots, "/shop/?per_page=100"), false)
  assert.equal(allowedByRobots("User-agent: *\nDisallow: /shop/", "/shop/page/2/"), false)
  assert.equal(allowedByRobots("User-agent: GPTBot\nDisallow: /", "/shop/page/2/"), true)
  assert.equal(allowedByRobots("User-agent: *\nDisallow: /shop\nAllow: /shop/page/", "/shop/page/2/"), true)
})

test("Prix HT : la boutique affiche exactement le prix TTC de Joutech", () => {
  for (let amount = 1; amount <= 60_000; amount += 1) assert.equal(withVat(withoutVat(amount)), amount)
  assert.equal(withVat(withoutVat(1290.5)), 1290.5)
})

const product = (id: string, reference: string | null, price: number): WatchedProduct => ({ id, name: "Produit " + id, sku: "EK-" + id, reference, price, stock: 10, category: null, brand: null })
const stored = (key: string, price: number | null, more: Partial<StoredOffer> = {}): StoredOffer => ({ key, exact: true, name: key, url: "https://joutech.ma/x/", price, inStock: true, previous: null, changedAt: null, stockChangedAt: null, ...more })

test("Correspondance : référence déclarée, sinon celle du nom", () => {
  const { offers } = readPage(fakePage([{ id: 1, name: "A", sku: "910 006866", price: "1" }, { id: 2, name: "B (X-500)", sku: "", price: "2" }, { id: 3, name: "C (15 pouces)", sku: "AUTRE", price: "3" }], 1, 1))
  assert.deepEqual(matchOffers(offers, new Set(["910006866", "X500"])).map(offer => [offer.id, offer.key, offer.exact]), [["1", "910006866", true], ["2", "X500", false]])
})

test("Comparaison : hausse, baisse, égal, grand écart, prix gardé, introuvable", () => {
  const { lines, missing } = compare(
    [product("1", "A-1", 100), product("2", "B2", 100), product("3", "C3", 100), product("4", "D4", 100), product("5", null, 100), product("6", "E5", 100), product("7", "F6", 100)],
    [stored("A1", 132), stored("B2", 114), stored("C3", 120), stored("D4", 260), stored("E5", 130), stored("F6", null)], new Map([["6", 130], ["1", 131]]))
  const by = Object.fromEntries(lines.map(line => [line.id, line]))
  assert.deepEqual(["1", "2", "3", "4", "7"].map(id => by[id].kind), ["hausse", "baisse", null, "hausse", null])
  assert.deepEqual([by["1"].large, by["4"].large, Math.round(by["1"].gap)], [false, true, 10])
  assert.deepEqual([by["6"].kept, isWaiting(by["6"]), by["1"].kept], [true, false, false])
  assert.deepEqual(missing.map(item => item.id), ["5"])
  // Deux fiches pour une référence : celle qui a un prix et du stock l’emporte.
  const twice = compare([product("1", "A1", 100)], [stored("A1", null), stored("A1", 150, { inStock: false }), stored("A1", 140), stored("A1", 90, { exact: false })], new Map())
  assert.equal(twice.lines[0].theirs, 140)
})

test("Stock : rupture, retour, et choix gardé jusqu’au prochain changement", () => {
  const products = [product("1", "A1", 100), { ...product("2", "B2", 100), stock: 0 }, product("3", "C3", 100), product("4", "D4", 100)]
  const offers = [stored("A1", 120, { inStock: false }), stored("B2", 120), stored("C3", 120), stored("D4", 120, { inStock: false })]
  const { lines } = compare(products, offers, new Map(), new Map([["4", 0], ["1", 1]]))
  assert.deepEqual(lines.map(line => [line.stockChange, stockWaiting(line)]), [["rupture", true], ["retour", true], [null, false], ["rupture", false]])
})

test("Envoi de Joutech : prix affiché, stock, signature", () => {
  process.env.SESSION_SECRET = "secret-de-test-0123456789-abcdefghij"
  const body = JSON.stringify({ id: 12, name: "Souris &#8211; (AB-1)", sku: "AB-1", permalink: "https://joutech.ma/souris/?x=1", price: "88.33", stock_status: "outofstock", status: "publish",
    price_html: '<del aria-hidden="true"><span class="woocommerce-Price-amount amount"><bdi>1.200&nbsp;<span>DH</span></bdi></span></del> <ins aria-hidden="true"><span class="woocommerce-Price-amount amount"><bdi>1.060&nbsp;<span>DH</span></bdi></span></ins> <small>TTC</small>' })
  assert.deepEqual(readPush(body), { published: true, offer: { id: "12", name: "Souris – (AB-1)", url: "https://joutech.ma/souris/", reference: "AB-1", codes: ["AB-1"], price: 1060, inStock: false } })
  assert.equal(readPush(JSON.stringify({ id: 1, name: "X", price: "1290.50" }))?.offer.price, 1290.5)
  assert.deepEqual([readPush("webhook_id=3"), readPush("null"), readPush('{"id":"1; DROP"}')], [null, null, null])
  const good = createHmac("sha256", pushKey()!).update(body, "utf8").digest("base64")
  assert.deepEqual([isSigned(body, good), isSigned(body + " ", good), isSigned(body, null), isSigned(body, "AAAA")], [true, false, false, false])
})

// ---- Avec une vraie base ----------------------------------------------------

const url = process.env.TEST_DATABASE_URL
const local = url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname)
const options = { skip: local ? false : "TEST_DATABASE_URL absente ou non locale" }
const catalogue = (change: Record<number, Partial<Fake>> = {}): Fake[] => Array.from({ length: 40 }, (_, index) => ({ id: index + 1, name: `Article ${index + 1}`, sku: `PJ-${index + 1}`, price: "240", ...change[index + 1] }))

before(() => { if (local) process.env.DATABASE_URL = url })
beforeEach(async () => {
  if (!local) return
  const { sql } = await import("../lib/db")
  await sql`DROP TABLE IF EXISTS joutech_runs, joutech_prices, joutech_decisions, joutech_reports`
  await sql`DELETE FROM products WHERE id LIKE 'pj-%'`
  for (const [id, reference, price] of [["pj-1", "PJ-1", 100], ["pj-2", "PJ-2", 200], ["pj-30", "PJ-30", 220], ["pj-absent", "PJ-ABSENT", 50]] as const) {
    await sql`INSERT INTO products (id, name, slug, sku, description, product_type, price, status, stock_quantity, images)
      VALUES (${id}, ${"Produit " + id}, ${id}, ${id.toUpperCase()}, ${"Texte\n\nRéférence fournisseur: " + reference}, 'sale', ${price}, 'active', 10, '[]')`
  }
})
const mine = <T extends { id: string }>(items: T[]) => items.filter(item => item.id.startsWith("pj-"))

test("Lecture : par tranches, une fois par jour, sans modifier un seul prix", options, async () => {
  const { advance } = await import("../lib/admin/suivi-prix/run")
  const { currentState } = await import("../lib/admin/suivi-prix/store")
  const { sql } = await import("../lib/db")
  assert.equal((await currentState()).run, null)
  const shop = fakeJoutech(catalogue({ 2: { price: "240" }, 30: { price: "990", stock: false } }))
  const first = await advance({ seconds: 0.001, fetcher: shop.get })
  assert.ok(["en cours", "finie"].includes(first.state))
  let last = first
  for (let turn = 0; last.state === "en cours" && turn < 10; turn++) last = await advance({ seconds: 5, fetcher: shop.get })
  assert.equal(last.state, "finie")
  assert.equal(last.problem, null)
  // Chaque page est lue une seule fois, et jamais une adresse avec paramètre.
  assert.deepEqual(shop.calls.filter(call => call.includes("/shop/")).length, shop.pages)
  assert.ok(shop.calls.every(call => !call.includes("?")))
  assert.equal((await advance({ seconds: 5, fetcher: shop.get })).state, "faite")
  const state = await currentState()
  assert.deepEqual(mine(state.lines).map(line => [line.id, line.ours, line.theirs, line.kind, line.inStock]), [["pj-1", 120, 240, "hausse", true], ["pj-2", 240, 240, null, true], ["pj-30", 264, 990, "hausse", false]])
  assert.deepEqual(mine(state.missing).map(item => item.id), ["pj-absent"])
  assert.deepEqual((await sql`SELECT price FROM products WHERE id LIKE 'pj-%' ORDER BY id`).map(row => Number(row.price)), [100, 200, 220, 50])
  // Seules nos références sont gardées.
  assert.equal(Number((await sql`SELECT count(*) FROM joutech_prices WHERE reference_key NOT IN ('PJ1', 'PJ2', 'PJ30')`)[0].count), 0)
})

test("Décisions : appliquer, garder, annuler, et rien si le prix a bougé", options, async () => {
  const { advance } = await import("../lib/admin/suivi-prix/run")
  const { currentState, decide, undo } = await import("../lib/admin/suivi-prix/store")
  const { sql } = await import("../lib/db")
  const read = async (change: Record<number, Partial<Fake>> = {}) => assert.equal((await advance({ force: true, seconds: 20, fetcher: fakeJoutech(catalogue(change)).get })).state, "finie")
  const price = async (id: string) => Number((await sql`SELECT price FROM products WHERE id = ${id}`)[0].price)
  const line = async (id: string) => (await currentState()).lines.find(item => item.id === id)!
  await read({ 30: { price: "300" } })

  assert.deepEqual(await decide("prix", [{ id: "pj-1", ours: 120, theirs: 240 }, { id: "pj-30", ours: 264, theirs: 299 }, { id: "inconnu", ours: 1, theirs: 1 }], true, "essai"), { done: 1, skipped: 2 })
  assert.deepEqual([await price("pj-1"), await price("pj-30"), (await line("pj-1")).kind], [200, 220, null])

  assert.deepEqual(await decide("prix", [{ id: "pj-30", ours: 264, theirs: 300 }], false, "essai"), { done: 1, skipped: 0 })
  assert.deepEqual([await price("pj-30"), (await line("pj-30")).kept], [220, true])

  const { undo: last } = await currentState()
  assert.equal(last?.count, 1)
  assert.deepEqual(await undo(last!.batch), { done: 1 })
  assert.deepEqual([await price("pj-1"), (await currentState()).undo], [100, null])
  await assert.rejects(() => undo(last!.batch), /n’est plus la dernière/)

  // Joutech change de prix : la question se pose à nouveau.
  await sql`UPDATE joutech_runs SET started_at = started_at - interval '1 minute'`
  await read({ 30: { price: "310" } })
  const again = await line("pj-30")
  assert.deepEqual([again.kept, again.previous, again.theirs, again.changedAt !== null], [false, 300, 310, true])
})

test("Stock : rendre indisponible, remettre en vente avec l’ancienne quantité, annuler", options, async () => {
  const { advance } = await import("../lib/admin/suivi-prix/run")
  const { currentState, decide, undo } = await import("../lib/admin/suivi-prix/store")
  const { sql } = await import("../lib/db")
  const read = async (change: Record<number, Partial<Fake>> = {}) => {
    await sql`UPDATE joutech_runs SET started_at = started_at - interval '1 minute'`.catch(() => {})
    assert.equal((await advance({ force: true, seconds: 20, fetcher: fakeJoutech(catalogue(change)).get })).state, "finie")
  }
  const stock = async () => Number((await sql`SELECT stock_quantity FROM products WHERE id = 'pj-1'`)[0].stock_quantity)
  const line = async () => (await currentState()).lines.find(item => item.id === "pj-1")!
  await sql`UPDATE products SET stock_quantity = 7 WHERE id = 'pj-1'`
  await read({ 1: { stock: false } })
  assert.equal((await line()).stockChange, "rupture")
  assert.deepEqual(await decide("stock", [{ id: "pj-1", ours: 6, theirs: 0 }], true, "essai"), { done: 0, skipped: 1 })
  assert.deepEqual(await decide("stock", [{ id: "pj-1", ours: 7, theirs: 0 }], true, "essai"), { done: 1, skipped: 0 })
  assert.deepEqual([await stock(), (await line()).stockChange], [0, null])
  await read()
  assert.equal((await line()).stockChange, "retour")
  await decide("stock", [{ id: "pj-1", ours: 0, theirs: 1 }], true, "essai")
  assert.equal(await stock(), 7)
  const { undo: last } = await currentState()
  assert.deepEqual([last?.field, last?.count], ["stock", 1])
  await undo(last!.batch)
  assert.equal(await stock(), 0)
  assert.equal(Number((await sql`SELECT price FROM products WHERE id = 'pj-1'`)[0].price), 100)
})

test("Flux : seules nos références signées entrent, sans toucher à la boutique", options, async () => {
  process.env.SESSION_SECRET = "secret-de-test-0123456789-abcdefghij"
  const { POST } = await import("../app/api/flux/produits/route")
  const { currentState } = await import("../lib/admin/suivi-prix/store")
  const { sql } = await import("../lib/db")
  const push = (topic: string, value: object | string, signed = true) => {
    const body = typeof value === "string" ? value : JSON.stringify(value)
    return POST(new Request("https://ekwip.ma/api/flux/produits", { method: "POST", body, headers: { "x-wc-webhook-topic": topic, ...(signed ? { "x-wc-webhook-signature": createHmac("sha256", pushKey()!).update(body).digest("base64") } : {}) } }))
  }
  const item = { id: 1, name: "Article 1", sku: "PJ-1", price: "240", stock_status: "instock", status: "publish", permalink: "https://joutech.ma/produit-1/" }
  assert.equal((await push("", "webhook_id=5", false)).status, 200)
  assert.equal((await push("product.updated", item, false)).status, 401)
  assert.equal((await currentState()).lines.length, 0)
  assert.equal((await push("product.updated", item)).status, 200)
  assert.equal((await push("product.updated", { ...item, id: 99, sku: "PAS-A-NOUS" })).status, 200)
  assert.equal(Number((await sql`SELECT count(*) FROM joutech_prices`)[0].count), 1)
  const state = await currentState()
  assert.deepEqual(mine(state.lines).map(line => [line.id, line.theirs, line.stockChange]), [["pj-1", 240, null]])
  assert.deepEqual([state.missing.length, state.pushedAt !== null], [0, true])
  await push("product.updated", { ...item, price: "250" })
  assert.deepEqual(mine((await currentState()).lines).map(line => [line.previous, line.theirs]), [[240, 250]])
  await push("product.deleted", { id: 1 })
  assert.equal(mine((await currentState()).lines)[0].stockChange, "rupture")
  assert.deepEqual((await sql`SELECT price, stock_quantity FROM products WHERE id = 'pj-1'`).map(row => [Number(row.price), row.stock_quantity]), [[100, 10]])
})

test("Refus ou panne : arrêt sans détour, derniers prix conservés", options, async () => {
  const { advance } = await import("../lib/admin/suivi-prix/run")
  const { currentState } = await import("../lib/admin/suivi-prix/store")
  const { sql } = await import("../lib/db")
  await advance({ seconds: 20, fetcher: fakeJoutech(catalogue()).get })
  const again = async (fetcher: ReturnType<typeof fakeJoutech>) => {
    await sql`UPDATE joutech_runs SET started_at = started_at - interval '1 minute'`
    return advance({ force: true, seconds: 20, fetcher: fetcher.get })
  }
  const refused = fakeJoutech(catalogue(), { status: { 1: 403 } })
  assert.match((await again(refused)).problem!, /refuse la lecture automatique/)
  assert.equal(refused.calls.filter(call => call.includes("/shop/")).length, 1)
  // Le lendemain, le robot ne revient pas de lui-même.
  await sql`UPDATE joutech_runs SET started_at = started_at - interval '2 days'`
  const next = fakeJoutech(catalogue())
  assert.deepEqual([(await advance({ seconds: 5, fetcher: next.get })).state, next.calls.length], ["faite", 0])
  const closed = fakeJoutech(catalogue(), { robots: "User-agent: *\nDisallow: /shop/" })
  assert.match((await again(closed)).problem!, /robots/)
  assert.equal(closed.calls.filter(call => call.includes("/shop/")).length, 0)
  assert.match((await again(fakeJoutech([]))).problem!, /illisible/)
  const state = await currentState()
  assert.equal(mine(state.lines).length, 3)
  assert.ok(state.reading?.problem)
})

test("E-mail du matin : seulement en cas de changement, une fois, au compte d’administration", options, async () => {
  const { advance, report } = await import("../lib/admin/suivi-prix/run")
  const { hashPassword } = await import("../lib/auth/password")
  const { sql } = await import("../lib/db")
  Object.assign(process.env, { ADMIN_EMAIL: "admin@example.com", ADMIN_PASSWORD_HASH: await hashPassword("une phrase de passe"), SESSION_SECRET: "secret-de-test-0123456789-abcdefghij" })
  const sent: Mail[] = []
  const transport = async (message: Mail) => { sent.push(message); return { data: { id: "1" }, error: null } }
  const day = async (change: Record<number, Partial<Fake>> = {}, status = {}) => {
    await sql`UPDATE joutech_runs SET started_at = started_at - interval '1 day', finished_at = finished_at - interval '1 day'`.catch(() => {})
    await sql`UPDATE joutech_prices SET changed_at = changed_at - interval '1 day', stock_changed_at = stock_changed_at - interval '1 day'`.catch(() => {})
    // Un jour à la fois, du plus ancien au plus récent : la date est la clé.
    await sql`WITH old AS (DELETE FROM joutech_reports RETURNING *) SELECT 1 FROM old`.then(() => {}).catch(() => {})
    for (const row of reports) row.days++
    if (reports.length) await sql`INSERT INTO joutech_reports (day, sent_at, problem) SELECT (now() AT TIME ZONE 'Africa/Casablanca')::date - r.days, now() - make_interval(days => r.days), r.problem FROM jsonb_to_recordset(${JSON.stringify(reports)}::jsonb) AS r(days int, problem text)`
    const { problem = null } = await advance({ seconds: 20, fetcher: fakeJoutech(catalogue(change), { status }).get })
    const result = await report(problem, transport)
    reports.push({ days: 0, problem })
    return result
  }
  const reports: { days: number; problem: string | null }[] = []
  assert.equal(await day({ 30: { price: "264" } }), "envoyé")
  assert.equal(sent[0].to, "admin@example.com")
  assert.match(sent[0].subject, /^Joutech : \d+ prix différents?$/)
  assert.match(sent[0].text, /PJ-1 : 120,00\u00a0DH, 240,00\u00a0DH \(\+100 %\)/)
  assert.match(sent[0].text, /https:\/\/ekwip\.ma\/admin\/catalogue\/prix-joutech/)
  assert.equal(await report(null, transport), "rien")
  assert.equal(await day({ 30: { price: "264" } }), "rien")
  assert.equal(await day({ 30: { price: "300", stock: false } }), "envoyé")
  assert.equal(sent[1].subject, "Joutech : 1 prix modifié, 1 stock à revoir")
  assert.match(sent[1].text, /PJ-30[\s\S]*En rupture chez Joutech, encore en vente chez nous[\s\S]*PJ-30/)
  assert.doesNotMatch(sent[1].text, /PJ-1 :/)
  // Une panne qui dure n’est signalée qu’une fois.
  assert.equal(await day({}, { 1: 403 }), "envoyé")
  assert.match(sent[2].subject, /lecture impossible/)
  assert.equal(await day({}, { 1: 403 }), "rien")
  assert.equal(sent.length, 3)
})
