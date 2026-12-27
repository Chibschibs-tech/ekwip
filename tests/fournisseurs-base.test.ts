/**
 * Mise à jour fournisseurs avec une vraie base, dans un schéma à part recréé à chaque essai :
 * les scripts SQL du projet y sont joués deux fois. Lancé seulement si TEST_DATABASE_URL est locale.
 */
import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { after, before, beforeEach, test } from "node:test"
import postgres from "postgres"
import type { Offer, SupplierId } from "../lib/admin/suppliers/model"

const url = process.env.TEST_DATABASE_URL
const local = url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname)
const options = { skip: local ? false : "TEST_DATABASE_URL absente ou non locale" }
const SCHEMA = "essai_fournisseurs", WHO = "essai@example.com"
let db: postgres.Sql

before(async () => {
  if (!local) return
  const address = new URL(url)
  address.searchParams.set("search_path", SCHEMA)
  process.env.DATABASE_URL = address.toString()
  db = postgres(address.toString(), { max: 4, onnotice: () => {} })
  await db.unsafe(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA}`)
  const script = async (name: string) => db.unsafe(await readFile(new URL(`../scripts/${name}.sql`, import.meta.url), "utf8"))
  for (const name of ["001-create-schema", "001b-create-clients-table", "003-add-order-type-migration", "007-families-categories-migration", "008-images-et-limites"]) await script(name)
  await addProducts()
  await script("010-offres-fournisseurs")
  await script("010-offres-fournisseurs")
})
after(async () => {
  if (!local) return
  await db.unsafe(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE`)
  await db.end()
})

/** Prix inventés, coefficient de vente 1,5. */
const PRODUCTS = [["AA-101", 100], ["AA-102", 200], ["AA-103", 300], ["AA-104", 400], ["AA-105", 500], ["AA-106", 600]] as const
async function addProducts() {
  await db`DELETE FROM products`
  for (const [index, [reference, cost]] of PRODUCTS.entries()) await db`INSERT INTO products (id, name, slug, sku, description, product_type, status, price, cost_price, stock_quantity)
    VALUES (${"p" + (index + 1)}, ${"Produit " + reference}, ${"produit-" + index}, ${"EK-BTQ-000" + (index + 1)}, ${`Produit ${reference}, noir\n\nRéférence fournisseur: ${reference}`}, 'sale', 'active', ${cost * 1.5}, ${cost}, 10)`
  await db`INSERT INTO products (id, name, slug, sku, product_type, status, price, cost_price) VALUES ('r1', 'Location', 'location', 'AA-101', 'rent', 'active', 50, 10)`
}
beforeEach(async () => {
  if (!local) return
  await db`DELETE FROM supplier_runs`
  await db`DELETE FROM supplier_lists`
  await db`DELETE FROM supplier_links`
  await db`DELETE FROM supplier_locks`
  await db`UPDATE supplier_settings SET coefficient = initial_coefficient, category_coefficients = '{}', rounding = 'none', threshold = 20`
  await addProducts()
})

const store = () => import("../lib/admin/suppliers/store")
const offer = (reference: string, price: number | null, extra: Partial<Offer> = {}): Offer =>
  ({ sheet: "Feuille", row: 3, reference, designation: "Désignation " + reference, brand: null, family: null, section: null, price, listPrice: null, availability: null, available: null, issue: null, ...extra })
async function upload(supplier: SupplierId, offers: Offer[], extra: { series?: string; date?: string } = {}) {
  const { createList } = await store()
  return (await createList({ supplier, series: "general", fileName: supplier + ".xlsx", fileHash: "a".repeat(64), date: "2026-12-01", total: offers.length, stats: { sheets: 1, ignored: 0 }, offers, ...extra }, WHO)).id
}
const begin = async (...lists: string[]) => (await (await store()).startRun(lists, WHO)).id
const view = async (id: string, kind: string | null = null) => (await store()).readRun(id, { kind, query: "", page: 1 })
/** Applique ce que montre l’écran, comme le fait la page. */
async function apply(id: string) {
  const { run, total } = await view(id)
  return (await store()).applyRun(id, { comparedAt: run.comparedAt!, count: total.selected }, WHO)
}
const values = async () => Object.fromEntries((await db`SELECT sku, price, cost_price, stock_quantity, status FROM products WHERE product_type = 'sale' ORDER BY sku`)
  .map(p => [p.sku, [Number(p.cost_price), Number(p.price), p.stock_quantity, p.status]]))
const sameList = PRODUCTS.map(([reference, cost]) => offer(reference + " ", cost))

test("Le coefficient de départ est mesuré sur le catalogue, les locations ne comptent pas", options, async () => {
  const settings = await (await store()).readSettings()
  assert.deepEqual([settings.coefficient, settings.threshold, settings.rounding], [1.5, 20, "none"])
})

test("Application : la base contient ce que montrait l’écran ; annulation : les valeurs d’avant reviennent", options, async () => {
  const { undoRun, decide } = await store()
  const start = await values()
  const id = await begin(await upload("joutech", [offer("aa101", 110), offer("AA-102", 190), offer("AA-103", 390), offer("AA-104", null), offer("AA-106", 600), offer("ZZ-900", 80, { designation: "Souris neuve, sans fil" }), offer("ZZ-901", 70)]))
  const { groups } = await view(id)
  assert.deepEqual(Object.entries(groups).map(([kind, g]) => [kind, g!.count, g!.selected]).sort(), [["absent", 1, 0], ["baisse", 1, 1], ["ecart", 1, 0], ["garde", 0, 0], ["hausse", 1, 1], ["inchange", 1, 0], ["moinscher", 0, 0], ["nc", 1, 0], ["nouveau", 2, 0]])
  await decide(id, { action: "select", keys: ["p3", "new:ZZ900", "p5"], selected: true }, WHO)
  const shown = (await view(id)).items.filter(item => item.selected).map(item => [item.newCost, item.newPrice, item.newStock])

  assert.deepEqual(await apply(id), { changed: 4, created: 1 })
  const now = await values()
  assert.deepEqual(now, { ...start, "EK-BTQ-0001": [110, 165, 10, "active"], "EK-BTQ-0002": [190, 285, 10, "active"], "EK-BTQ-0003": [390, 585, 10, "active"], "EK-BTQ-0005": [500, 750, 0, "active"], "EK-BTQ-0007": [80, 120, 10, "draft"] })
  assert.deepEqual(shown.map(String).sort(), ["EK-BTQ-0001", "EK-BTQ-0002", "EK-BTQ-0003", "EK-BTQ-0005", "EK-BTQ-0007"].map(sku => now[sku].slice(0, 3).join()).sort())
  const [created] = await db`SELECT name, slug, description FROM products WHERE sku = 'EK-BTQ-0007'`
  assert.deepEqual([created.name, created.slug, created.description], ["Souris neuve", "souris-neuve-ek-btq-0007", "Souris neuve, sans fil\n\nRéférence fournisseur: ZZ-900"])
  assert.deepEqual(await db`SELECT price, cost_price FROM products WHERE id = 'r1'`.then(rows => rows.map(r => [Number(r.price), Number(r.cost_price)])), [[50, 10]])

  const journal = (await view(id))
  assert.deepEqual([journal.run.status, journal.run.appliedBy, journal.total.count, journal.run.canUndo, journal.run.summary], ["applied", WHO, 5, true, { hausse: 1, baisse: 1, ecart: 1, absent: 1, nouveau: 1 }])
  assert.deepEqual(await undoRun(id, WHO), { restored: 4, removed: 1, kept: 0 })
  assert.deepEqual(await values(), start)
  await assert.rejects(undoRun(id, WHO), /dernière mise à jour/)
})

test("Le même fichier une seconde fois ne change rien", options, async () => {
  const offers = [offer("AA-101", 110), ...sameList.slice(1)]
  await apply(await begin(await upload("joutech", offers)))
  const first = await db`SELECT id, price, cost_price, updated_at FROM products ORDER BY id`
  const again = await begin(await upload("joutech", offers))
  const { groups, total } = await view(again)
  assert.deepEqual([Object.keys(groups).filter(kind => groups[kind as "hausse"]!.count), total.selected], [["inchange"], 0])
  await assert.rejects(apply(again), /Aucune ligne/)
  assert.deepEqual(await db`SELECT id, price, cost_price, updated_at FROM products ORDER BY id`, first)
})

test("Deux applications simultanées : une seule passe", options, async () => {
  const { applyRun } = await store()
  const id = await begin(await upload("joutech", [offer("AA-101", 110), ...sameList.slice(1), offer("ZZ-900", 80)]))
  await (await store()).decide(id, { action: "select-all", kind: "nouveau", query: "", selected: true }, WHO)
  const { run, total } = await view(id)
  const results = await Promise.allSettled(Array.from({ length: 5 }, () => applyRun(id, { comparedAt: run.comparedAt!, count: total.selected }, WHO)))
  assert.deepEqual(results.map(result => result.status).sort(), ["fulfilled", "rejected", "rejected", "rejected", "rejected"])
  assert.ok(results.every(result => result.status === "fulfilled" || /déjà été appliquée/.test(result.reason.message)))
  assert.deepEqual([(await values())["EK-BTQ-0001"].slice(0, 2), Object.keys(await values()).length], [[110, 165], 7])
  const undo = await Promise.allSettled([1, 2, 3].map(async () => (await store()).undoRun(id, WHO)))
  assert.equal(undo.filter(result => result.status === "fulfilled").length, 1)
})

test("Un produit modifié après la comparaison bloque tout, puis la comparaison est refaite", options, async () => {
  const id = await begin(await upload("joutech", [offer("AA-101", 110), offer("AA-102", 210), ...sameList.slice(2)]))
  const { run, total } = await view(id)
  await db`UPDATE products SET price = 999 WHERE id = 'p2'`
  const start = await values()
  await assert.rejects((await store()).applyRun(id, { comparedAt: run.comparedAt!, count: total.selected }, WHO), /1 produit a été modifié/)
  assert.deepEqual(await values(), start)
  // Refaite : le prix saisi entre-temps passe dans « Prix saisis à la main ».
  assert.deepEqual((await view(id, "manuel")).items.map(item => [item.productId, item.oldPrice, item.selected]), [["p2", 999, false]])
  await assert.rejects((await store()).applyRun(id, { comparedAt: run.comparedAt!, count: total.selected }, WHO), /refaite entre-temps/)
  assert.deepEqual(await apply(id), { changed: 1, created: 0 })
})

test("Une sélection modifiée dans une autre fenêtre n’est pas appliquée à l’aveugle", options, async () => {
  const { applyRun, decide } = await store()
  const id = await begin(await upload("joutech", [offer("AA-101", 110), offer("AA-102", 210), ...sameList.slice(2)]))
  const { run, total } = await view(id)
  await decide(id, { action: "select", keys: ["p1"], selected: false }, WHO)
  await assert.rejects(applyRun(id, { comparedAt: run.comparedAt!, count: total.selected }, WHO), /autre fenêtre/)
})

test("Une écriture pendant l’application attend son tour et n’est jamais écrasée", options, async () => {
  const id = await begin(await upload("joutech", [offer("AA-101", 110), offer("AA-102", 210), ...sameList.slice(2)]))
  let applying: Promise<unknown> = Promise.resolve()
  await db.begin(async tx => {
    await tx`UPDATE products SET price = 777 WHERE id = 'p2'`
    applying = apply(id).catch(error => error)
    await new Promise(done => setTimeout(done, 300))
  })
  assert.match(String(await applying), /modifié/)
  assert.deepEqual([(await values())["EK-BTQ-0001"][1], (await values())["EK-BTQ-0002"][1]], [150, 777])
})

test("Annulation : un prix modifié depuis est gardé et signalé, un brouillon publié aussi", options, async () => {
  const { undoRun, decide } = await store()
  const id = await begin(await upload("joutech", [offer("AA-101", 110), offer("AA-102", 210), ...sameList.slice(2), offer("ZZ-900", 80), offer("ZZ-901", 80)]))
  await decide(id, { action: "select-all", kind: "nouveau", query: "zz", selected: true }, WHO)
  await apply(id)
  await db`UPDATE products SET price = 170, updated_at = now() WHERE id = 'p1'`
  await db`UPDATE products SET name = 'Nouveau nom', updated_at = now() WHERE id = 'p2'`
  await db`UPDATE products SET status = 'active', updated_at = now() WHERE sku = 'EK-BTQ-0007'`
  assert.deepEqual(await undoRun(id, WHO), { restored: 1, removed: 1, kept: 2 })
  const now = await values()
  assert.deepEqual([now["EK-BTQ-0001"].slice(0, 2), now["EK-BTQ-0002"].slice(0, 2), now["EK-BTQ-0007"][3], now["EK-BTQ-0008"]], [[110, 170], [200, 300], "active", undefined])
  assert.deepEqual((await view(id, "garde")).items.map(item => item.sku).sort(), ["EK-BTQ-0001", "EK-BTQ-0007"])
})

test("Seule la dernière mise à jour s’annule, puis la précédente", options, async () => {
  const { undoRun } = await store()
  const first = await begin(await upload("joutech", [offer("AA-101", 110), ...sameList.slice(1)])); await apply(first)
  const second = await begin(await upload("joutech", [offer("AA-101", 115), ...sameList.slice(1)])); await apply(second)
  await assert.rejects(undoRun(first, WHO), /dernière/)
  await undoRun(second, WHO)
  assert.equal((await values())["EK-BTQ-0001"][0], 110)
  await undoRun(first, WHO)
  assert.equal((await values())["EK-BTQ-0001"][0], 100)
})

test("Un fichier ne remplace que la liste du même contenu ; les autres restent valables", options, async () => {
  const general = await upload("joutech", sameList.slice(0, 3)), ink = await upload("joutech", sameList.slice(3), { series: "consommables" }), disway = await upload("disway", [offer("AA-101", 90)])
  const first = await begin(general, ink, disway)
  assert.equal((await view(first)).groups.absent, undefined)
  await (await store()).decide(first, { action: "offer", key: "p1", offer: disway + ":0" }, WHO)
  await apply(first)
  const second = await begin(await upload("joutech", [offer("AA-101", 105), offer("AA-102", 200)], { date: "2026-12-20" }))
  const { run, groups } = await view(second)
  assert.deepEqual(run.lists.map(list => [list.supplier, list.series, list.carried]).sort(), [["disway", "general", true], ["joutech", "consommables", true], ["joutech", "general", false]])
  assert.equal(groups.absent!.count, 1) // AA-103 a disparu du tarif général, pas les consommables
  assert.equal(groups.moinscher!.count, 1)
})

test("Indisponible puis de retour sur une liste : le stock d’avant revient", options, async () => {
  const { decide } = await store()
  const gone = await begin(await upload("joutech", sameList.slice(1)))
  await decide(gone, { action: "select-all", kind: "absent", query: "aa-101", selected: true }, WHO)
  await apply(gone)
  assert.deepEqual((await values())["EK-BTQ-0001"], [100, 150, 0, "active"])
  const back = await begin(await upload("joutech", sameList))
  assert.deepEqual((await view(back, "retour")).items.map(item => [item.productId, item.newStock, item.selected]), [["p1", 10, true]])
  await apply(back)
  assert.equal((await values())["EK-BTQ-0001"][2], 10)
})

test("Prix verrouillé et rapprochement confirmé : retenus d’un mois à l’autre", options, async () => {
  const { setLock, readLock, decide } = await store()
  await db`UPDATE products SET price = 199 WHERE id = 'p1'`
  await setLock("p1", true, WHO)
  const id = await begin(await upload("joutech", [offer("AA-101", 105), ...sameList.slice(1, 5)]), await upload("disway", [offer("AA-106#ABF", 610)]))
  assert.deepEqual((await view(id, "verrouille")).items.map(item => [item.newCost, item.newPrice, item.locked]), [[105, 199, true]])
  assert.deepEqual((await view(id, "rapprochement")).items.map(item => item.productId), ["p6"])
  await decide(id, { action: "select-all", kind: "rapprochement", query: "", selected: true }, WHO)
  await decide(id, { action: "link", keys: null, same: true }, WHO)
  assert.deepEqual((await view(id)).items.filter(item => item.productId === "p6").map(item => [item.kind, item.newCost, item.reasons]), [["hausse", 610, ["seul-disway", "lien"]]])
  await apply(id)
  assert.deepEqual([(await values())["EK-BTQ-0001"].slice(0, 2), (await values())["EK-BTQ-0006"].slice(0, 2)], [[105, 199], [610, 915]])
  assert.deepEqual(await readLock("p1"), { locked: true })
  const next = await begin(await upload("disway", [offer("AA-106#ABF", 620)]))
  assert.deepEqual((await view(next, "hausse")).items.map(item => [item.productId, item.newCost]), [["p6", 620]])
  // « Ce n’est pas le même produit » : le lien est défait et la ligne redevient un nouveau produit.
  await decide(next, { action: "link", keys: ["p6"], same: false }, WHO)
  assert.deepEqual((await view(next, "nouveau")).items.map(item => item.key), ["new:AA106#ABF"])
})

test("Réglages : le coefficient et l’exception d’une catégorie refont la comparaison en cours", options, async () => {
  const { saveSettings, decide, saveColumnMap, readSettings } = await store()
  await db`INSERT INTO categories (id, name, slug) VALUES ('cat-ups', 'Onduleurs', 'onduleurs') ON CONFLICT DO NOTHING`
  await db`UPDATE products SET category_id = 'cat-ups' WHERE id = 'p1'`
  const id = await begin(await upload("joutech", [...sameList, offer("ZZ-900", 80)]))
  await saveSettings({ coefficient: 1.6, categories: { "cat-ups": 1.7 }, rounding: "none", threshold: 20 }, WHO)
  assert.deepEqual((await view(id, "hausse")).items.map(item => [item.productId, item.newPrice]).sort(), [["p1", 170], ["p2", 320], ["p3", 480], ["p4", 640], ["p5", 800], ["p6", 960]])
  await decide(id, { action: "category", key: "new:ZZ900", id: "cat-ups" }, WHO)
  assert.deepEqual((await view(id, "nouveau")).items.map(item => [item.categoryId, item.newPrice]), [["cat-ups", 136]])
  await saveColumnMap({ signature: "a|b", columns: { reference: 0 } })
  await saveColumnMap({ signature: "c|d", columns: { reference: 1 } })
  assert.deepEqual((await readSettings()).columnMaps, { "a|b": { reference: 0 }, "c|d": { reference: 1 } })
})

test("Envoi en plusieurs parties : une liste incomplète est refusée, un envoi répété ne double rien", options, async () => {
  const { createList, addOffers, startRun } = await store()
  const { id } = await createList({ supplier: "joutech", series: "general", fileName: "a.xlsx", fileHash: "b".repeat(64), date: "2026-12-01", total: 6, stats: { sheets: 1, ignored: 0 }, offers: sameList.slice(0, 4) }, WHO)
  await assert.rejects(startRun([id], WHO), /en entier/)
  await addOffers(id, { from: 0, total: 6, offers: sameList.slice(0, 4) })
  await addOffers(id, { from: 4, total: 6, offers: sameList.slice(4) })
  const run = await begin(id)
  assert.deepEqual((await view(run)).run.lists.map(list => list.count), [6])
  await assert.rejects(startRun(["list-inconnue"], WHO), /en entier/)
})

test("Un numéro d’article déjà pris au même instant : l’application recommence", options, async () => {
  const { decide } = await store()
  const id = await begin(await upload("joutech", [...sameList, offer("ZZ-900", 80)]))
  await decide(id, { action: "select-all", kind: "nouveau", query: "", selected: true }, WHO)
  let applying: Promise<unknown> = Promise.resolve()
  await db.begin(async tx => {
    await tx`INSERT INTO products (id, name, slug, sku, product_type, price) VALUES ('px', 'X', 'x', 'EK-BTQ-0007', 'sale', 1)`
    applying = apply(id)
    await new Promise(done => setTimeout(done, 300))
  })
  assert.deepEqual(await applying, { changed: 0, created: 1 })
  assert.equal((await values())["EK-BTQ-0008"][0], 80)
})
