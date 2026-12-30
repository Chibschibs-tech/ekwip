import assert from "node:assert/strict"
import { before, beforeEach, test } from "node:test"
import NAMES from "../data/noms.json"
import PLAN from "../data/classement.json"
import { presentProduct, searchWords } from "../lib/catalogue/names"
import { HEIRS } from "../lib/catalogue/specs"

const names = Object.entries(NAMES as Record<string, string>)
const imported = (name: string, reference = "X-1") => ({ name, description: `${name}, caractéristique\n\nRéférence fournisseur: ${reference}` })

test("Noms : un par produit, lisibles, sans code interne du fournisseur", () => {
  assert.equal(names.length, 723)
  for (const [sku, name] of names) {
    assert.match(sku, /^EK-BTQ-\d{4}$/)
    assert.ok(name.length >= 12 && name.length <= 100, sku)
    assert.match(name, /^(?:PC|Mini|Écran|Serveur|Imprimante|Copieur|Traceur|Fax|Scanner|Toner|Cartouche|Bouteille|Papier|Vidéoprojecteur|Module|Téléviseur|Support|Pointeur|Télécommande|Switch|Point|Lot|Routeur|Modem|Répéteur|Système|Kit|Adaptateur|Passerelle|Windows|Microsoft|Antivirus|Kaspersky|Onduleur|Multiprise|Carte|Régulateur|Disque|SSD|Clé|Mémoire|Smartphone|Tablette|Clavier|Souris|Ensemble|Trackball|Sac|Sacoche|Station|Hub|Convertisseur|Casque|Écouteurs|Haut-parleur|Webcam|Coussinets)/, sku + " " + name)
    assert.doesNotMatch(name, /EMEA|N\/A|RETAIL|  |\s$|garantie|"|''|\b(?:MONITOR|WIRELESS|MOUSE|KEYBOARD|BLACK|HEADSET|SACOCHE|SOURIS)\b/, sku + " " + name)
  }
})

test("Noms : le nom clair remplace la désignation importée, jamais un nom saisi à la main", () => {
  const source = imported("LOGITECH Mouse M171 (Wireless Mouse - BLACK)")
  assert.equal(presentProduct({ sku: "EK-BTQ-0634", ...source }).name, "Souris sans fil Logitech M171, noir")
  assert.equal(presentProduct({ sku: "EK-BTQ-0634", name: "Souris choisie par Ekwip", description: source.description }).name, "Souris choisie par Ekwip")
  assert.equal(presentProduct({ sku: "AUTRE", ...source }).name, "LOGITECH Mouse M171")
  assert.equal(presentProduct({ sku: "constructor", ...source }).name, "LOGITECH Mouse M171")
  // Désignation fausse : le filtre se lit dans le nom corrigé.
  assert.equal(presentProduct({ sku: "EK-BTQ-0636", ...imported("LOGITECH Mouse M171 (Wireless Mouse - WHITE)") }).designation.name, "Souris sans fil Logitech M171, bleu-gris")
})

test("Recherche : les mots des acheteurs mènent au bon produit", () => {
  assert.match(searchWords("Vidéoprojecteur Epson EB-W49"), /data show/)
  assert.match(searchWords("Écran Dell E2425H"), /moniteur/)
  assert.doesNotMatch(searchWords("Écran de projection mural manuel Eyeplay"), /moniteur/)
  assert.match(searchWords("Clé USB Verbatim PinStripe"), /flash disque/)
})

test("Classement : chaque nouvelle catégorie reprend les filtres prévus par le code", () => {
  for (const [origin, ids] of Object.entries(HEIRS)) for (const id of ids) assert.equal(PLAN.categories.find(category => category.id === id)?.filtersFrom, origin, id)
  assert.equal(PLAN.categories.length, Object.values(HEIRS).flat().length)
})

// ---- Avec une vraie base ----------------------------------------------------

const url = process.env.TEST_DATABASE_URL
const local = url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname)
const options = { skip: local ? false : "TEST_DATABASE_URL absente ou non locale" }

before(() => { if (local) process.env.DATABASE_URL = url })
beforeEach(async () => {
  if (!local) return
  const { sql } = await import("../lib/db")
  await sql`DROP TABLE IF EXISTS classement_moves`
  await sql`DELETE FROM products WHERE id LIKE 'cl-%'`
  await sql`INSERT INTO categories (id, name, slug) VALUES ('cat-laptops', 'Ordinateurs portables', 'ordinateurs-portables'), ('cat-storage', 'Stockage', 'stockage') ON CONFLICT DO NOTHING`
  await sql`DELETE FROM categories WHERE id IN ('cat-input', 'cat-bags') AND NOT EXISTS (SELECT 1 FROM products WHERE category_id IN ('cat-input', 'cat-bags'))`
  for (const [id, sku, category] of [["cl-1", "EK-BTQ-0191", "cat-laptops"], ["cl-2", "EK-BTQ-0194", "cat-storage"], ["cl-3", "EK-BTQ-0530", "cat-storage"]] as const) {
    await sql`DELETE FROM products WHERE sku = ${sku}`
    await sql`INSERT INTO products (id, name, slug, sku, product_type, price, status, stock_quantity, category_id) VALUES (${id}, ${id}, ${id}, ${sku}, 'sale', 10, 'active', 10, ${category})`
  }
})

test("Classement : appliquer, relancer sans effet, annuler, et respecter un choix fait à la main", options, async () => {
  const { applyClassement, classementState, undoClassement } = await import("../lib/admin/classement")
  const { sql } = await import("../lib/db")
  const mine = async () => Object.fromEntries((await sql`SELECT p.id, p.category_id, b.slug AS brand FROM products p LEFT JOIN brands b ON b.id = p.brand_id WHERE p.id LIKE 'cl-%'`).map(row => [row.id, [row.category_id, row.brand]]))
  const shelves = async () => (await sql`SELECT id, sort_order, description FROM categories ORDER BY id`).map(row => Object.values(row).join("|"))
  await sql`UPDATE categories SET sort_order = 8, description = 'Texte écrit par Ekwip' WHERE id = 'cat-storage'`
  const original = await shelves()
  const start = await classementState()
  assert.ok(start.waiting.categories >= 1 && start.waiting.brands >= 1)

  const done = await applyClassement()
  assert.deepEqual([done.waiting, done.done], [{ categories: 0, brands: 0 }, { categories: start.waiting.categories, brands: start.waiting.brands }])
  // cl-2 n’était pas à sa place d’origine : quelqu’un l’a déjà classé, il ne bouge pas.
  assert.deepEqual(await mine(), { "cl-1": ["cat-input", null], "cl-2": ["cat-storage", null], "cl-3": ["cat-storage", "toshiba"] })
  assert.deepEqual((await applyClassement()).done, done.done)
  // L’ordre suit le classement, le texte écrit à la main reste.
  assert.deepEqual(Object.values((await sql`SELECT sort_order, description FROM categories WHERE id = 'cat-storage'`)[0]), [14, "Texte écrit par Ekwip"])

  await sql`UPDATE products SET category_id = 'cat-storage' WHERE id = 'cl-1'`
  assert.deepEqual((await undoClassement()).done, { categories: 0, brands: 0 })
  assert.deepEqual(await mine(), { "cl-1": ["cat-storage", null], "cl-2": ["cat-storage", null], "cl-3": ["cat-storage", null] })
  assert.deepEqual(await shelves(), original)
  assert.equal(Number((await sql`SELECT count(*) FROM brands WHERE id = 'brand-toshiba'`)[0].count), 0)
})
