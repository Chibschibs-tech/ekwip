/**
 * Parcours avec une vraie base. Lancés seulement si TEST_DATABASE_URL vise une base locale de test :
 *   createdb ekwip_test && DATABASE_URL=postgresql://…@localhost/ekwip_test pnpm db:migrate --seed
 *   TEST_DATABASE_URL=postgresql://…@localhost/ekwip_test pnpm test
 */
import assert from "node:assert/strict"
import { before, test } from "node:test"
import type { Checkout } from "../lib/demandes"

const url = process.env.TEST_DATABASE_URL
const local = url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname)
const options = { skip: local ? false : "TEST_DATABASE_URL absente ou non locale" }

const order = (changes: Partial<Checkout> = {}): Checkout => ({
  name: "Client Test", email: `client-${crypto.randomUUID()}@example.com`, phone: "0612345678", company: "", ice: "",
  delivery: { address: "12 rue des Tests", city: "Rabat", postalCode: "" }, billing: null, payment: "bank_transfer", notes: "", accepted: true,
  items: [{ id: "test-ecran", quantity: 2 }], expectedTotal: 2400, token: crypto.randomUUID(), ...changes,
})

before(async () => {
  if (!local) return
  process.env.DATABASE_URL = url
  const { sql } = await import("../lib/db")
  await sql`DELETE FROM order_items`
  await sql`DELETE FROM orders`
  await sql`DELETE FROM products WHERE id LIKE 'test-%' OR sku LIKE 'TEST-%'`
  await sql`INSERT INTO products (id, name, slug, sku, description, product_type, price, cost_price, status, stock_quantity, images) VALUES
    ('test-ecran', 'Écran test', 'test-ecran', 'TEST-ECRAN', ${"Écran test, 27 pouces\n\nRéférence fournisseur: SECRET-REF"}, 'sale', 1000, 777.77, 'active', 10, '[]'),
    ('test-epuise', 'Produit épuisé', 'test-epuise', 'TEST-EPUISE', NULL, 'sale', 100, 50, 'active', 0, '[]'),
    ('test-brouillon', 'Produit masqué', 'test-brouillon', 'TEST-BROUILLON', NULL, 'sale', 100, 50, 'draft', 5, '[]')`
})

test("Commande : montants lus en base, commande et articles enregistrés ensemble", options, async () => {
  const { placeOrder } = await import("../lib/orders")
  const { sql } = await import("../lib/db")
  const placed = await placeOrder(order())
  assert.equal(placed.state, "saved")
  if (placed.state !== "saved") return
  const [row] = await sql`SELECT * FROM orders WHERE id = ${placed.id}`
  assert.deepEqual([Number(row.subtotal), Number(row.tax), Number(row.shipping), Number(row.total)], [2000, 400, 0, 2400])
  assert.equal(row.billing_address.paymentMethod, "bank_transfer")
  const items = await sql`SELECT * FROM order_items WHERE order_id = ${placed.id}`
  assert.deepEqual(items.map(item => [item.product_id, Number(item.price), Number(item.total)]), [["test-ecran", 1000, 2000]])
})

test("Commande : la campagne d’origine est retrouvée avec elle", options, async () => {
  const { placeOrder } = await import("../lib/orders")
  const { listOrders } = await import("../lib/admin/sales")
  const { readOrigin } = await import("../lib/origine")
  const origine = readOrigin("https://ekwip.ma/boutique?utm_source=facebook&utm_medium=paid_social&utm_campaign=rentree", "")!
  const placed = await placeOrder(order({ origine }))
  assert.equal(placed.state, "saved")
  const saved = (await listOrders()).find(item => placed.state === "saved" && item.id === placed.id)
  assert.deepEqual([saved?.origin?.channel, saved?.origin?.campaign, saved?.origin?.page], ["Meta Ads", "rentree", "/boutique"])
})

test("Un total falsifié ou périmé n’est pas enregistré", options, async () => {
  const { placeOrder } = await import("../lib/orders")
  const { sql } = await import("../lib/db")
  const forged = order({ expectedTotal: 1 })
  const refused = await placeOrder(forged)
  assert.equal(refused.state, "changed")
  if (refused.state === "changed") assert.equal(refused.cart.totals.total, 2400)
  assert.equal((await sql`SELECT 1 FROM orders WHERE customer_email = ${forged.email}`).length, 0)
})

test("Produits épuisés, masqués ou inconnus refusés", options, async () => {
  const { placeOrder } = await import("../lib/orders")
  for (const id of ["test-epuise", "test-brouillon", "inconnu"]) assert.equal((await placeOrder(order({ items: [{ id, quantity: 1 }], expectedTotal: 170 }))).state, "unavailable", id)
})

test("Double envoi : une seule commande", options, async () => {
  const { placeOrder } = await import("../lib/orders")
  const same = order()
  const first = await placeOrder(same), second = await placeOrder(same)
  assert.equal(second.state, "duplicate")
  assert.equal("number" in first && first.number, "number" in second && second.number)
})

test("Numéros uniques, même après une suppression ou en cas de commandes simultanées", options, async () => {
  const { placeOrder } = await import("../lib/orders")
  const { sql } = await import("../lib/db")
  await sql`DELETE FROM orders WHERE id = (SELECT id FROM orders ORDER BY created_at ASC LIMIT 1)`
  const results = await Promise.all(Array.from({ length: 5 }, () => placeOrder(order())))
  const numbers = results.map(result => ("number" in result ? result.number : null))
  assert.equal(new Set(numbers).size, 5)
  assert.ok(numbers.every(number => /^ORD-\d{4}-\d{4}$/.test(number ?? "")))
})

test("Quatre commandes en dix minutes au plus par adresse", options, async () => {
  const { placeOrder } = await import("../lib/orders")
  const email = `rafale-${crypto.randomUUID()}@example.com`
  const states = []
  for (let i = 0; i < 5; i++) states.push((await placeOrder(order({ email }))).state)
  assert.deepEqual(states, ["saved", "saved", "saved", "saved", "limited"])
})

test("Le catalogue public ne contient ni coût, ni fournisseur, ni stock", options, async () => {
  const { getCatalogue } = await import("../lib/catalogue/store")
  const { priceCart } = await import("../lib/cart")
  const catalogue = await getCatalogue()
  const detail = catalogue.bySlug.get("test-ecran")!.detail
  const cart = await priceCart([{ id: "test-ecran", quantity: 1 }])
  const text = JSON.stringify([detail, cart])
  assert.doesNotMatch(text, /777|SECRET-REF|fournisseur|cost|stock/i)
  assert.equal(catalogue.bySlug.get("test-brouillon"), undefined)
})

test("Import : une colonne absente ne vide pas le produit, une ligne fausse est signalée", options, async () => {
  const { importProducts, findProduct } = await import("../lib/admin/products")
  const defaults = { productType: "sale", status: "draft", createBrands: false } as const
  const result = await importProducts([
    { "SKU": "TEST-ECRAN", "Prix HT": "1 100,00" }, { "SKU": "TEST-NOUVEAU", "Nom": "Nouveau", "Prix HT": 50 },
    { "SKU": "TEST-FAUX", "Nom": "Faux", "Prix HT": "abc" }, { "SKU": "TEST-MARQUE", "Nom": "X", "Prix HT": 5, "Marque": "Inconnue SARL" }, { "Nom": "Sans référence" },
  ], 2, defaults)
  assert.deepEqual([result.created, result.updated, result.errors.map(error => error.row)], [1, 1, [4, 5, 6]])
  const updated = await findProduct("test-ecran")
  assert.deepEqual([updated.price, updated.costPrice, updated.stockQuantity, updated.name], [1100, 777.77, 10, "Écran test"])
})

test("Limite de fréquence partagée en base", options, async () => {
  const { allow } = await import("../lib/rate-limit")
  const who = crypto.randomUUID()
  const results = []
  for (let i = 0; i < 4; i++) results.push(await allow("test", who, { limit: 3, seconds: 60 }))
  assert.deepEqual(results, [true, true, true, false])
})

test("Mot de passe oublié : l’ancien est refusé, le lien sert une fois, la variable reste prioritaire", options, async () => {
  const { sql } = await import("../lib/db")
  const { hashPassword } = await import("../lib/auth/password")
  const { createResetToken, readAdminSession, readResetToken, resetAdminPassword, signInAdmin } = await import("../lib/auth/admin")
  const saved = { ...process.env }
  const email = `admin-${crypto.randomUUID()}@example.com`
  const old = "ancien mot de passe", fresh = "nouveau mot de passe"
  try {
    Object.assign(process.env, { SESSION_SECRET: "secret-de-test-0123456789-abcdefghij", ADMIN_EMAIL: email, ADMIN_PASSWORD_HASH: await hashPassword(old) })
    // Une ligne ancienne de la table, au même nom, ne donne aucun accès.
    await sql`INSERT INTO admin_users (id, name, email, password_hash, role) VALUES (${"ancien-" + crypto.randomUUID().slice(0, 8)}, 'Ancien', ${email}, ${await hashPassword("ligne ancienne")}, 'viewer')`
    assert.equal(await signInAdmin(email, "ligne ancienne"), null)
    const session = await signInAdmin(email, old)
    assert.equal((await readAdminSession(session))?.email, email)

    const link = (await createResetToken())!, other = (await createResetToken())!
    assert.equal(await resetAdminPassword(link, "court"), null)
    assert.equal(await resetAdminPassword(link + "x", fresh), null)
    assert.equal(await resetAdminPassword(link, fresh), email)
    assert.equal(await signInAdmin(email, old), null)
    assert.ok(await signInAdmin(email, fresh))
    assert.equal(await readAdminSession(session), null)
    for (const used of [link, other]) {
      assert.equal(await readResetToken(used), null)
      assert.equal(await resetAdminPassword(used, "encore un autre mot"), null)
    }
    assert.equal((await sql`SELECT 1 FROM admin_users WHERE email = ${email}`).length, 1)

    // Accès de secours : une nouvelle valeur dans l’hébergement remplace le mot de passe gardé en base.
    process.env.ADMIN_PASSWORD_HASH = await hashPassword("accès de secours")
    assert.equal(await signInAdmin(email, fresh), null)
    assert.ok(await signInAdmin(email, "accès de secours"))
  } finally {
    await sql`DELETE FROM admin_users WHERE email = ${email}`
    process.env = saved
  }
})

test("Migration 009 : anciennes valeurs converties, ajouts gardés, sans effet la seconde fois", options, async () => {
  const { readFile } = await import("node:fs/promises")
  const { default: postgres } = await import("postgres")
  const script = await readFile(new URL("../scripts/009-caracteristiques.sql", import.meta.url), "utf8")
  const db = postgres(url!, { max: 1, onnotice: () => {} })
  const cancelled = new Error("essai annulé")
  try {
    await db.begin(async tx => {
      await tx`DELETE FROM attributes`
      await tx`INSERT INTO attributes (id, name, slug, type, values, categories) VALUES
        ('attr-ram', 'Mémoire RAM', 'ram', 'select', '["8GB", "16GB", "1,5 To"]', '["cat-laptops", "cat-perso"]'),
        ('attr-screen', 'Diagonale', 'ecran', 'select', '["13\\""]', '["cat-laptops"]'),
        ('attr-perso', 'Garantie', 'garantie', 'text', '[]', '[]')`
      await tx`UPDATE products SET attributes = '{"attr-ram": "16GB", "attr-storage": "1TB SSD", "attr-screen": "15.6\\"", "attr-color": "Gris sidéral"}' WHERE id = 'test-ecran'`
      const state = async () => JSON.stringify([await tx`SELECT * FROM attributes ORDER BY id`, await tx`SELECT id, attributes, updated_at FROM products ORDER BY id`])
      await tx.unsafe(script)
      const once = await state()
      const [ram] = await tx`SELECT * FROM attributes WHERE id = 'attr-ram'`
      assert.equal(ram.values.includes("16GB"), false)
      assert.equal(ram.values.includes("16 Go"), true)
      assert.equal(ram.values.at(-1), "1,5 To")
      assert.equal(ram.categories.includes("cat-perso"), true)
      const names = new Map((await tx`SELECT id, name FROM attributes`).map(row => [row.id, row.name]))
      assert.equal(names.get("attr-screen"), "Diagonale")
      assert.equal(names.get("attr-perso"), "Garantie")
      assert.equal(names.has("attr-warranty"), false)
      const [product] = await tx`SELECT attributes FROM products WHERE id = 'test-ecran'`
      assert.deepEqual(product.attributes, { "attr-ram": "16 Go", "attr-storage": "1 To SSD", "attr-screen": "15,6 pouces", "attr-color": "Gris sidéral" })
      await tx.unsafe(script)
      assert.equal(await state(), once)
      throw cancelled
    })
  } catch (error) { if (error !== cancelled) throw error } finally { await db.end() }
})
