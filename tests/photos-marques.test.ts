import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import { FOUND, officialAddress, publishBrandPhotos, readPhotoAt } from "../lib/admin/photos/marques"
import { picture } from "./faux-icecat"

const local = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")
const reply = (body: BodyInit | null, init?: ResponseInit) => async () => new Response(body, init)

test("Photos des marques : une seule entrée par article, adresses officielles seulement", () => {
  const skus = FOUND.flatMap(item => item.skus)
  assert.equal(new Set(skus).size, skus.length)
  for (const item of FOUND) {
    assert.ok(item.skus.length && item.photos.length >= 1 && item.photos.length <= 4, item.page)
    assert.equal(new Set(item.photos).size, item.photos.length, item.page)
    assert.equal(new URL(item.page).protocol, "https:")
    for (const photo of item.photos) assert.ok(officialAddress(photo), photo)
  }
})

test("Photos des marques : aucune autre adresse n’est appelée", async () => {
  for (const address of ["http://www.eaton.com/a", "https://www.eaton.com.exemple.test/a", "https://exemple.test/a", "https://www.eaton.com:8443/a", "https://nom@www.eaton.com/a", "https://127.0.0.1/a", "", "/a"])
    assert.equal(officialAddress(address), null, address)
  assert.equal(await readPhotoAt("https://exemple.test/a", () => assert.fail("appel interdit")), null)
  const calls: string[] = []
  assert.equal(await readPhotoAt("https://www.eaton.com/a", async url => { calls.push(url.href); return new Response(null, { status: 302, headers: { location: "http://169.254.169.254/" } }) }), null)
  assert.deepEqual(calls, ["https://www.eaton.com/a"], "une redirection vers un autre serveur est refusée")
  const moved = async (url: URL) => (url.hostname === "www.eaton.com" ? new Response(null, { status: 302, headers: { location: "https://dynamicmedia.eaton.com/b" } }) : new Response("photo"))
  assert.equal((await readPhotoAt("https://www.eaton.com/a", moved))?.toString(), "photo", "Eaton renvoie vers son second serveur")
  assert.equal(await readPhotoAt("https://www.eaton.com/a", reply("trop", { headers: { "content-length": "99999999" } })), null)
  assert.equal(await readPhotoAt("https://www.eaton.com/a", reply(null, { status: 404 })), null)
})

const sku = FOUND[0].skus[0]
let added = false
before(async () => {
  if (!local) return
  const { sql } = await import("../lib/db")
  const [known] = await sql`SELECT id FROM products WHERE sku = ${sku}`
  if (known) return
  added = true
  await sql`INSERT INTO products (id, name, slug, sku, product_type, price, status, stock_quantity, images) VALUES ('photo-marque', 'Article d’essai', 'photo-marque', ${sku}, 'sale', 100, 'active', 1, '[]')`
})
after(async () => {
  if (!local || !added) return
  const { sql } = await import("../lib/db")
  await sql`DELETE FROM products WHERE id = 'photo-marque'`
})

test("Photos des marques : publiées avec leur adresse, sans rien remplacer", { skip: !local && "base locale absente" }, async t => {
  if (!added) return t.skip("article déjà dans cette base")
  const { sql } = await import("../lib/db")
  const file = Buffer.from(await picture())
  assert.deepEqual(await publishBrandPhotos([sku, "INCONNU"], false, reply(null, { status: 403 })), { done: 0, skipped: 0, refused: [sku, "INCONNU"] })
  assert.deepEqual(await publishBrandPhotos([sku], false, reply("<html>")), { done: 0, skipped: 0, refused: [sku] })
  assert.deepEqual(await publishBrandPhotos([sku], false, async () => new Response(new Uint8Array(file))), { done: 1, skipped: 0, refused: [] })
  const rows = await sql`SELECT source, source_url, published FROM product_images WHERE product_id = 'photo-marque' ORDER BY position`
  assert.deepEqual(rows.map(row => [row.source, row.source_url, row.published]), FOUND[0].photos.map(photo => ["marque", photo, true]))
  assert.deepEqual(await publishBrandPhotos([sku], false, async () => new Response(new Uint8Array(file))), { done: 0, skipped: 1, refused: [] })
})
