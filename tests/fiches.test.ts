import assert from "node:assert/strict"
import { after, before, test } from "node:test"
import sharp from "sharp"
import { compare, readDesignation } from "../lib/admin/fiches/designation"
import { allowedAddress } from "../lib/admin/fiches/icecat"
import { capacity, processor, toAttributes, toTechnicalSheet } from "../lib/admin/fiches/mapping"
import { plain, readImages, readSheet } from "../lib/admin/fiches/parse"
import { preparePhoto } from "../lib/admin/fiches/photos"
import { lookups } from "../lib/admin/fiches/references"
import { answer, image, LAPTOP, picture, refusal, startFakeIcecat } from "./faux-icecat"

const sheet = (options: Parameters<typeof answer>[0]) => readSheet(answer(options).data)!

test("Références : fabricant d’abord, puis sans les ajouts du distributeur", () => {
  const product = (brand: string | null, reference: string, name = "Produit") => ({ brand, name, description: `${name}\n\nRéférence fournisseur: ${reference}` })
  assert.deepEqual(lookups(product("HP", "0X0X0EA")), [{ brand: "HP", code: "0X0X0EA" }])
  assert.deepEqual(lookups(product("CANON", "0000C000AA")).map(item => item.code), ["0000C000AA", "0000C000"])
  assert.deepEqual(lookups(product("Dell", "DL-Z0000HM-3Y")).map(item => item.code), ["DL-Z0000HM-3Y", "Z0000HM"])
  assert.deepEqual(lookups(product("ARUBA", "X000A")).map(item => item.brand), ["Aruba", "HPE"])
  assert.deepEqual(lookups(product(null, "0000-000", "JABRA CASQUE")), [{ brand: "Jabra", code: "0000-000" }])
  assert.deepEqual(lookups(product(null, "0000", "Marque inconnue")), [])
  assert.deepEqual(lookups({ brand: "HP", name: "Sans référence", description: null }), [])
  assert.deepEqual(lookups(product("Dell", "DL-CONFIG"), { code: " 210-XXXX " }), [{ brand: "Dell", code: "210-XXXX" }])
})

test("Portable : valeurs du vocabulaire commun, rien d’inventé", () => {
  assert.deepEqual(toAttributes(sheet({ groups: LAPTOP })), {
    "attr-processor": "Intel Core i5", "attr-ram": "16 Go", "attr-storage": "512 Go SSD", "attr-gpu": "Intégrée", "attr-os": "Windows 11 Pro", "attr-usage": "Professionnel",
    "attr-screen": "15,6 pouces", "attr-resolution": "Full HD", "attr-refresh": "60 Hz", "attr-panel": "IPS", "attr-color": "Argent",
  })
  assert.deepEqual(toAttributes(sheet({ groups: {} })), {})
  assert.equal(processor("Intel Core Ultra 7"), "Intel Core Ultra 7")
  assert.equal(processor("Intel® Core™ 5"), "Intel Core 5")
  assert.equal(processor("AMD Ryzen™ AI 7"), "AMD Ryzen AI 7")
  assert.equal(processor("NXP ColdFire V5x"), undefined)
  assert.deepEqual(["1000 Go", "1 To", "512 GB", "1,5 To", "beaucoup"].map(capacity), ["1 To", "1 To", "512 Go", "1,5 To", undefined])
})

test("Imprimante, écran, onduleur, routeur et consommable", () => {
  const printer = (values: Record<number, [string, string]>) => toAttributes(sheet({ category: [304, "Imprimantes multifonctions"], groups: { 0: ["Détails", values] } }))
  assert.deepEqual(printer({
    78: ["Technologie d'impression", "A jet d'encre thermique"], 39107: ["Système de réservoir d'encre", "Oui"], 11422: ["Impression", "Impression couleur"], 12024: ["Copier", "Copie couleur"],
    12021: ["Numérisation", "Numérisation couleur"], 12022: ["Télécopier", "Non"], 17727: ["Taille de papier", "A4"], 3239: ["Wifi", "Oui"], 1347: ["Ethernet/LAN", "Non"], 23798: ["Port USB", "Oui"], 1766: ["Couleur du produit", "Blanc"],
  }), { "attr-print-tech": "Réservoir d’encre", "attr-print-color": "Couleur", "attr-print-functions": "Multifonction", "attr-print-format": "A4", "attr-connect": "Wi-Fi · USB", "attr-product-type": "Imprimante" })
  assert.equal(printer({ 78: ["Technologie d'impression", "A jet d'encre thermique"] })["attr-print-tech"], "Jet d’encre")
  assert.deepEqual(toAttributes(sheet({ category: [222, "Écrans plats de PC"], groups: { 5: ["Écran", { 944: ["Taille de l'écran", "68,6 cm (27\")"], 1585: ["Résolution", "2560 x 1440 pixels"], 7450: ["Taux", "100 Hz"], 15285: ["Type de panneau", "TN"] }] } })),
    { "attr-screen": "27 pouces", "attr-resolution": "QHD", "attr-refresh": "100 Hz", "attr-panel": "TN" })
  assert.deepEqual(toAttributes(sheet({ category: [817, "Alimentations d'énergie non interruptibles"], groups: { 27: ["Puissance", { 1752: ["capacité", "1,6 kVA"] }] } })), { "attr-power": "1600 VA" })
  assert.deepEqual(toAttributes(sheet({ category: [3982, "Routeurs sans fil"], groups: { 12: ["Ports", { 2312: ["Nombre de port ethernet LAN (RJ-45)", "4"] }] } })), { "attr-product-type": "Routeur" })
  assert.deepEqual(toAttributes(sheet({ category: [7408, "Recharges d'encre pour imprimante"], groups: { 0: ["Détails", { 1766: ["Couleur du produit", "Noir"] }] } })), { "attr-product-type": "Bouteille d’encre" })
})

test("Désignation et fiche : la désignation l’emporte et le produit est signalé", () => {
  const read = (text: string) => { const { ram, storage, processor: chip, model } = readDesignation("Nom", text); return [ram, storage, chip, model] }
  assert.deepEqual(read("Portable, Intel® Core™ i5-1334U (12 MB cache), 8GB DDR4/ 512GB M,2 SSD"), ["8 Go", "512 Go", "Intel Core i5", "1334U"])
  assert.deepEqual(read("Portable Ultra 7-155U, 16GB, 2x8GB, DDR5 5600 MHz, PCIe® NVMe™ 1 To, RTX 4060 8GB GDDR6"), ["16 Go", "1 To", "Intel Core Ultra 7", "155U"])
  assert.deepEqual(read("Portable AMD Ryzen™ AI 7 350, 32 Go LPDDR5x, 1TB SSD"), ["32 Go", "1 To", "AMD Ryzen AI 7", "350"])
  assert.deepEqual(read("Tour AMD Ryzen™ 5 8645HS, 512GB SSD + 1TB HDD"), [undefined, undefined, "AMD Ryzen 5", "8645HS"])
  const laptop = sheet({ groups: LAPTOP })
  const check = (description: string) => compare({ name: "Portable", description }, laptop, toAttributes(laptop))

  const same = check("Portable, Core i5-1334U, 16 Go RAM DDR5, 512 Go SSD")
  assert.deepEqual([same.conflicts, same.unread, same.attributes["attr-ram"]], [[], [], "16 Go"])
  const other = check("Portable, Core i7-1355U, 8 Go RAM DDR5, 1 To SSD")
  assert.deepEqual(other.conflicts.map(item => [item.name, item.designation, item.source]), [["Mémoire RAM", "8 Go", "16 Go"], ["Stockage", "1 To", "512 Go SSD"], ["Processeur", "Intel Core i7 1355U", "Intel Core i5 1334U"]])
  for (const key of ["attr-ram", "attr-storage", "attr-processor", "attr-gpu"]) assert.equal(other.attributes[key], undefined, key)
  assert.doesNotMatch(JSON.stringify(toTechnicalSheet(laptop, other.groups)), /16 Go|512 Go|1334U/)
  assert.deepEqual(check("Portable 15 pouces").unread, ["la mémoire", "le stockage", "le processeur"])

  // Système et taille d’écran : même règle, avec une tolérance d’arrondi.
  const free = check('Portable, Core i5-1334U, 16 Go RAM DDR5, 512 Go SSD, Écran 14" FHD, FreeDos')
  assert.deepEqual(free.conflicts.map(item => [item.name, item.designation, item.source]), [["Taille d’écran", "14 pouces", "15,6 pouces"], ["Système", "Sans système (FreeDOS)", "Windows 11 Pro"]])
  assert.doesNotMatch(JSON.stringify([free.attributes, toTechnicalSheet(laptop, free.groups)]), /Windows|15,6|1920|IPS/)
  assert.deepEqual(check("Portable (15,6 pouces), Core i5-1334U, 16 Go RAM DDR5, 512 Go SSD, Windows 11 Professionnel").conflicts, [])
  const monitor = sheet({ category: [222, "Écrans plats de PC"], groups: { 5: ["Écran", { 944: ["Taille de l'écran", "60,5 cm (23.8\")"] }] } })
  assert.deepEqual(compare({ name: "Écran", description: 'Écran 24", 100 Hz' }, monitor, toAttributes(monitor)).conflicts, [])
  assert.equal(compare({ name: "Écran", description: 'Écran 27", 100 Hz' }, monitor, toAttributes(monitor)).conflicts[0].name, "Taille d’écran")
})

test("Fiche technique : thèmes utiles, sans garantie étrangère ni emballage", () => {
  const groups = toTechnicalSheet(sheet({ groups: LAPTOP }))
  assert.deepEqual(groups.map(group => group.name).sort(), ["Carte graphique", "Mémoire", "Présentation", "Processeur", "Stockage", "Système et logiciels", "Écran"].sort())
  const text = JSON.stringify(groups)
  assert.doesNotMatch(text, /garantie|colis|Indisponible|position de march/i)
  assert.match(text, /Fréquence d’actualisation maximale/)
  assert.match(text, /Taille de l’écran/)
})

test("Valeurs hostiles, manquantes ou malformées", () => {
  assert.equal(plain("<img src=x onerror=alert(1)>Bleu<script>alert(1)</script> &amp; vert\u202e\u0000"), "Bleu & vert")
  assert.equal(plain("Port 1<br>Port 2\n\nPort 3, , "), "Port 1, Port 2, Port 3")
  assert.equal(plain("1,6 kVA"), "1,6 kVA")
  assert.equal(plain({ toString: () => "objet" }), "")
  const start = Date.now()
  plain(",".repeat(200_000) + "x"); plain("<script>".repeat(20_000)); plain("&".repeat(200_000))
  assert.ok(Date.now() - start < 500, "un texte piégé ne bloque pas le serveur")

  for (const value of [null, undefined, "texte", [], {}, { GeneralInfo: null }, { GeneralInfo: { Title: "Sans identifiant" } }]) assert.equal(readSheet(value), null)
  const odd = readSheet({ GeneralInfo: { IcecatId: 1 }, Gallery: [null, 3, { ID: 1 }, { ID: 2, Pic: 5 }], FeaturesGroups: [{ Features: [{}, null, { Feature: { ID: "x", Name: { Value: "Nom" } }, PresentationValue: null }] }, "x"] })!
  assert.deepEqual([odd.images, odd.groups], [[], []])
  const hostile = sheet({ groups: { 5: ["<b>Écran</b>", { 1: ["<a href='javascript:x'>Lien</a>", "<iframe src=//mal.example></iframe>Texte"] }] } })
  assert.deepEqual(toTechnicalSheet(hostile), [{ name: "Écran", items: [["Lien", "Texte"]] }])
})

test("Images : le logo de la marque n’est pas une photo, la vue principale passe devant", () => {
  const url = (name: string) => "https://images.icecat.biz/img/gallery/" + name
  const images = readImages([
    image(url("annotee.jpg"), { No: "1", Type: "ProductImageAnnotated" }), image(url("dos.jpg"), { No: "3" }), image(url("face.jpg"), { No: "2", IsMain: "Y" }), image(url("dos.jpg?token=x"), { No: "4" }),
    image(url("logo.jpg"), { Type: "BrandLogo" }), image("https://images.icecat.biz/img/brand/x.jpg"), image(url("defaut.jpg"), { No: "999", IsMain: "Y" }), image(url("privee.jpg"), { IsPrivate: "1" }),
    image(url("geante.jpg"), { No: "5", PicWidth: "20000", Pic500x500: url("reduite.jpg") }),
  ])
  assert.deepEqual(images.map(item => item.address.split("/").pop()), ["face.jpg", "dos.jpg", "reduite.jpg", "annotee.jpg"])
})

test("Adresses : seulement https chez Icecat", () => {
  const saved = process.env.ICECAT_TEST_URL
  delete process.env.ICECAT_TEST_URL
  assert.ok(allowedAddress("https://images.icecat.biz/img/a.jpg"))
  for (const address of ["http://images.icecat.biz/a.jpg", "https://icecat.biz.mal.example/a.jpg", "https://malicecat.biz/a.jpg", "https://x@images.icecat.biz/a.jpg", "https://images.icecat.biz:8443/a.jpg",
    "http://127.0.0.1/a.jpg", "http://169.254.169.254/latest/meta-data", "file:///etc/passwd", "//images.icecat.biz/a.jpg", "", null, 3]) assert.equal(allowedAddress(address), null, String(address))
  // L’adresse d’essai ne peut viser que cette machine.
  process.env.ICECAT_TEST_URL = "http://mal.example"
  assert.equal(allowedAddress("http://mal.example/a.jpg"), null)
  if (saved) process.env.ICECAT_TEST_URL = saved
  else delete process.env.ICECAT_TEST_URL
})

test("Photos : WebP sur fond blanc, taille limitée, faux fichiers refusés", async () => {
  const photo = (await preparePhoto(await picture(2400, 1600)))!
  const [large, small] = await Promise.all([sharp(photo.data).metadata(), sharp(photo.small).metadata()])
  assert.deepEqual([large.format, large.width, large.height, large.hasAlpha, small.width], ["webp", 1000, 667, false, 480])
  assert.ok(photo.data.length <= 120_000 && photo.small.length <= 30_000)
  const corner = await sharp(photo.data).extract({ left: 0, top: 0, width: 1, height: 1 }).raw().toBuffer()
  assert.deepEqual([...corner], [255, 255, 255])
  const heavy = (await preparePhoto(await sharp({ create: { width: 1500, height: 1500, channels: 3, background: "#888", noise: { type: "gaussian", mean: 128, sigma: 60 } } }).jpeg().toBuffer()))!
  assert.ok(heavy.data.length < 420_000, "même une image très détaillée reste raisonnable")
  assert.equal(await preparePhoto(await picture(120, 90)), null)
  assert.equal(await preparePhoto(Buffer.from("<html>pas une image</html>")), null)
  assert.equal(await preparePhoto(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><script>alert(1)</script></svg>')), null)
})

// ---- Parcours complet : base locale et faux serveur ----------------------------------

const url = process.env.TEST_DATABASE_URL
const local = url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname)
const options = { skip: local ? false : "TEST_DATABASE_URL absente ou non locale" }
let fake: Awaited<ReturnType<typeof startFakeIcecat>>
let outage = 0
const IDS = ["fiche-portable", "fiche-ecart", "fiche-main", "fiche-absente", "fiche-reservee", "fiche-logo", "fiche-panne", "fiche-sans-image"]

before(async () => {
  if (!local) return
  process.env.DATABASE_URL = url
  const photo = await picture()
  fake = await startFakeIcecat((address, _request, origin) => {
    if (address.pathname.startsWith("/img/")) {
      if (address.pathname.includes("ailleurs")) return { status: 302, body: "", headers: { location: "http://mal.example/x.png" } }
      return address.pathname.includes("texte") ? { type: "text/html", body: "<html></html>" } : { type: "image/png", body: photo }
    }
    const pictures = [1, 2, 3, 4, 5].map(n => image(`${origin}/img/gallery/vue-${n}.png?access_token=SECRET`, { ID: n, No: String(n) }))
    const code = address.searchParams.get("ProductCode")
    switch (code) {
      case "F-PORTABLE": case "F-ECART": case "F-MAIN": return { body: answer({ brand: "HP", code: code!, groups: LAPTOP, images: [image(origin + "/img/gallery/texte.png", { No: "0" }), image(origin + "/img/ailleurs.png", { No: "0" }), ...pictures] }) }
      case "F-LOGO": return { body: answer({ brand: "HP", code, groups: LAPTOP, images: [image(origin + "/img/brand/logo.png", { Type: "BrandLogo", No: "999" })] }) }
      case "F-RESERVEE": return refusal(404, 14)
      case "F-SANS-IMAGE": return { body: answer({ brand: "HP", code, groups: LAPTOP, images: [image(origin + "/img/gallery/texte.png")] }) }
      case "F-PANNE": return outage-- > 0 ? { status: 503, body: "panne" } : { body: answer({ brand: "HP", code, groups: LAPTOP }) }
    }
    return refusal(404, 8, "Le produit demand&eacute; n’est pas pr&eacute;sent")
  })
  process.env.ICECAT_TEST_URL = fake.origin
  const { sql } = await import("../lib/db")
  await sql`DELETE FROM products WHERE id LIKE 'fiche-%'`
  await sql`DELETE FROM rate_limits WHERE key LIKE 'fiches:%'`
  await sql`INSERT INTO brands (id, name, slug) VALUES ('fiche-hp', 'HP', 'fiche-hp') ON CONFLICT (id) DO NOTHING`
  for (const id of IDS) {
    const text = id === "fiche-ecart" ? "Portable, Core i5-1334U, 8 Go RAM DDR5, 512 Go SSD" : "Portable, Core i5-1334U, 16 Go RAM DDR5, 512 Go SSD"
    await sql`INSERT INTO products (id, name, slug, sku, description, brand_id, product_type, price, status, stock_quantity, images, attributes) VALUES (${id}, 'Portable', ${id}, ${id.toUpperCase()},
      ${`${text}\n\nRéférence fournisseur: ${id.toUpperCase().replace("FICHE-", "F-")}`}, 'fiche-hp', 'sale', 1000, 'active', 1,
      ${JSON.stringify(id === "fiche-main" ? ["data:image/webp;base64,AAAA"] : [])}::jsonb, ${JSON.stringify(id === "fiche-main" ? { "attr-color": "Bleu nuit" } : {})}::jsonb)`
  }
})
after(async () => {
  if (!local) return
  await fake.close()
  delete process.env.ICECAT_TEST_URL
  const { sql } = await import("../lib/db")
  await sql`DELETE FROM products WHERE id LIKE 'fiche-%'`
  await sql`DELETE FROM brands WHERE id = 'fiche-hp'`
})

const access = (value: string) => {
  assert.equal(process.env.ICECAT_TEST_URL, fake.origin, "les essais n’appellent jamais le vrai service")
  for (const name of ["ICECAT_USERNAME", "ICECAT_API_TOKEN", "ICECAT_CONTENT_TOKEN"]) process.env[name] = value
}

test("Sans accès Icecat, la recherche explique ce qui manque", options, async () => {
  const { runBatch } = await import("../lib/admin/fiches")
  access("")
  assert.throws(() => runBatch("new"), /ICECAT_USERNAME, ICECAT_API_TOKEN, ICECAT_CONTENT_TOKEN/)
})

test("Recherche, publication, seconde recherche et retrait", options, async () => {
  const { decide, listSheets, readDetail, searchOne } = await import("../lib/admin/fiches")
  const { readPhoto, readPublishedSheet } = await import("../lib/catalogue/fiche")
  const { sql } = await import("../lib/db")
  access("jeton-de-test")
  const search = (id: string) => searchOne(id, { brand: null, code: null })
  const product = async (id: string) => (await sql`SELECT images, attributes, thumbnail FROM products WHERE id = ${id}`)[0]

  assert.equal((await search("fiche-portable")).state, "proposed")
  const pause = fake.calls.filter(call => call.path.startsWith("/img/")).map(call => call.at)
  assert.ok(pause.slice(1).every((at, index) => at - pause[index] >= 250), "une image à la fois, avec une pause")
  assert.equal(fake.calls[0].headers["api-token"], "jeton-de-test")
  assert.ok(fake.calls.filter(call => call.path.startsWith("/img/")).every(call => !call.headers["api-token"]), "le jeton n’accompagne pas les images")
  let detail = await readDetail("fiche-portable")
  assert.equal(detail.photos.length, 4)
  assert.deepEqual(detail.conflicts, [])
  assert.deepEqual((await product("fiche-portable")).images, [], "rien n’est publié avant la décision")
  assert.equal(await readPhoto(detail.photos[0].id, { small: false }), null, "une photo proposée n’est pas publique")
  assert.ok(await readPhoto(detail.photos[0].id, { small: false, proposed: true }))
  assert.equal((await sql`SELECT count(*)::int AS n FROM product_images WHERE source_url LIKE '%SECRET%' OR source_url IS NULL`)[0].n, 0)

  assert.deepEqual(await decide({ action: "publish", ids: ["fiche-portable"], photos: detail.photos.slice(0, 2).map(photo => photo.id), attributes: ["attr-ram", "attr-color"] }), { done: 1, skipped: 0 })
  let stored = await product("fiche-portable")
  assert.deepEqual(stored.attributes, { "attr-ram": "16 Go", "attr-color": "Argent" })
  assert.deepEqual(stored.images, detail.photos.slice(0, 2).map(photo => `/media/fiche/${photo.id}/0`))
  assert.equal(stored.thumbnail, stored.images[0])
  assert.ok(await readPhoto(detail.photos[0].id, { small: true }))
  assert.ok((await readPublishedSheet("fiche-portable"))!.groups.length > 4)

  // Une valeur corrigée à la main survit à une nouvelle recherche et à une nouvelle publication.
  await sql`UPDATE products SET attributes = attributes || '{"attr-color":"Gris platine"}' WHERE id = 'fiche-portable'`
  assert.equal((await search("fiche-portable")).state, "proposed")
  assert.deepEqual((await product("fiche-portable")).images, stored.images, "la version en ligne reste en place")
  await decide({ action: "publish", ids: ["fiche-portable"] })
  stored = await product("fiche-portable")
  assert.equal(stored.attributes["attr-color"], "Gris platine")
  assert.equal(stored.attributes["attr-processor"], "Intel Core i5")
  assert.equal(stored.images.length, 4)

  await decide({ action: "withdraw", ids: ["fiche-portable"] })
  assert.deepEqual(await product("fiche-portable"), { images: [], attributes: { "attr-color": "Gris platine" }, thumbnail: null })
  assert.equal(await readPublishedSheet("fiche-portable"), null)

  // Photo et couleur saisies à la main.
  await search("fiche-main")
  detail = await readDetail("fiche-main")
  assert.deepEqual([detail.handPhotos, detail.photos.length, detail.attributes.find(item => item.key === "attr-color")?.byHand], [1, 0, "Bleu nuit"])
  await decide({ action: "publish", ids: ["fiche-main"] })
  assert.deepEqual((await product("fiche-main")).images, ["data:image/webp;base64,AAAA"])
  assert.equal((await product("fiche-main")).attributes["attr-color"], "Bleu nuit")

  // Écart avec la désignation : jamais publié en groupe.
  await search("fiche-ecart")
  assert.deepEqual((await readDetail("fiche-ecart")).conflicts, [{ name: "Mémoire RAM", designation: "8 Go", source: "16 Go" }])
  assert.deepEqual(await decide({ action: "publish", ids: ["fiche-ecart", "fiche-portable"] }), { done: 0, skipped: 2 })
  assert.deepEqual(await decide({ action: "publish", ids: ["fiche-ecart"] }), { done: 1, skipped: 0 })
  assert.equal((await product("fiche-ecart")).attributes["attr-ram"], undefined)
  assert.doesNotMatch(JSON.stringify(await readPublishedSheet("fiche-ecart")), /16 Go/)

  assert.equal((await search("fiche-absente")).state, "absent")
  await search("fiche-reservee")
  await search("fiche-logo")
  assert.equal((await readDetail("fiche-logo")).missed, 0)
  await search("fiche-sans-image")
  assert.deepEqual([(await readDetail("fiche-sans-image")).missed, (await sql`SELECT fingerprint FROM product_sheets WHERE product_id = 'fiche-sans-image'`)[0].fingerprint], [1, null], "une photo manquée sera redemandée")
  const { products } = await listSheets()
  const state = (id: string) => { const item = products.find(entry => entry.id === id)!; return [item.state, item.reason, item.photos.length] }
  assert.deepEqual(state("fiche-absente"), ["absent", "missing", 0])
  assert.deepEqual(state("fiche-reservee"), ["absent", "restricted", 0])
  assert.deepEqual(state("fiche-logo"), ["proposed", null, 0])
})

test("Photos en lot : publiées, jamais écrasées par Icecat ni par erreur", options, async () => {
  const { savePhotos, listPhotoProducts } = await import("../lib/admin/photos")
  const { decide, readDetail, searchOne } = await import("../lib/admin/fiches")
  const { readPhoto } = await import("../lib/catalogue/fiche")
  const { sql } = await import("../lib/db")
  access("jeton-de-test")
  const id = "fiche-portable"
  const data = "data:image/png;base64," + Buffer.from(await picture()).toString("base64")
  const images = async () => (await sql`SELECT images, thumbnail FROM products WHERE id = ${id}`)[0]
  const send = (replace: boolean, ...names: string[]) => savePhotos({ ids: [id], replace, origin: "marque", photos: names.map(name => ({ name, data: name === "illisible" ? "data:image/png;base64,AAAA" : data })) })

  assert.deepEqual(await send(false, "a.png", "illisible", "b.png"), { done: 1, skipped: 0, refused: ["illisible"] })
  const first = await images()
  assert.equal(first.images.length, 2)
  assert.match(first.images[0], /^\/media\/photo\/[0-9a-f-]{36}\/0$/)
  assert.equal(first.thumbnail, first.images[0])
  assert.ok(await readPhoto(first.images[0].split("/")[3], { small: true }))
  assert.equal((await listPhotoProducts()).products.find(item => item.id === id)!.photos, 2)

  assert.deepEqual(await send(false, "c.png"), { done: 0, skipped: 1, refused: [] })
  assert.deepEqual(await images(), first, "sans demande explicite, rien n’est remplacé")

  // Icecat complète la fiche sans toucher à ces photos, à la publication comme au retrait.
  await searchOne(id, { brand: null, code: null })
  assert.deepEqual([(await readDetail(id)).handPhotos, (await readDetail(id)).photos.length], [2, 0])
  await decide({ action: "publish", ids: [id] })
  assert.deepEqual(await images(), first)
  await decide({ action: "withdraw", ids: [id] })
  assert.deepEqual(await images(), first)
  assert.ok(await readPhoto(first.images[1].split("/")[3], { small: false }))

  assert.equal((await send(true, "d.png")).done, 1)
  assert.equal((await images()).images.length, 1)
  assert.deepEqual((await sql`SELECT source, source_url FROM product_images WHERE product_id = ${id}`).map(row => ({ ...row })), [{ source: "marque", source_url: "d.png" }], "les anciennes ne restent pas en base")
  await assert.rejects(send(true, "illisible"), /200 pixels/)
  await sql`UPDATE products SET images = '[]', thumbnail = NULL WHERE id = ${id}`
})

test("Lots : reprise après une panne, puis plus rien à faire", options, async () => {
  const { runBatch } = await import("../lib/admin/fiches")
  const { sql } = await import("../lib/db")
  access("jeton-de-test")
  // Seuls les produits d’essai sont concernés : les autres sont considérés comme déjà cherchés, puis rendus à leur état.
  const others = (await sql`INSERT INTO product_sheets (product_id, state, reason) SELECT id, 'refused', 'test' FROM products WHERE id NOT LIKE 'fiche-%' ON CONFLICT DO NOTHING RETURNING product_id`).map(row => row.product_id)
  try {
    await sql`DELETE FROM product_sheets WHERE product_id = 'fiche-panne'`
    outage = 1
    const first = await runBatch("new")
    assert.deepEqual([first.done, first.proposed, first.remaining], [1, 1, 0], "un essai suffit après une panne passagère")
    const calls = fake.calls.length
    const second = await runBatch("new", new Date(first.since))
    assert.deepEqual([second.done, second.remaining, fake.calls.length], [0, 0, calls], "relancer ne demande rien à Icecat")

    await sql`DELETE FROM product_sheets WHERE product_id IN ('fiche-panne', 'fiche-logo')`
    outage = 99
    await sql`UPDATE product_sheets SET state = 'refused' WHERE product_id LIKE 'fiche-%'`
    const partial = await runBatch("new", new Date())
    assert.deepEqual([partial.done, partial.failed, partial.remaining], [2, 1, 0], "une panne n’arrête pas les autres produits")
    outage = 0

    await sql`INSERT INTO rate_limits (key, count, reset_at) VALUES ('fiches:recherche', 1, now() + interval '1 minute')`
    await assert.rejects(runBatch("new"), /déjà en cours/)
    await sql`DELETE FROM rate_limits WHERE key = 'fiches:recherche'`

    await sql`UPDATE product_sheets SET state = 'absent', checked_at = now() - interval '1 day' WHERE product_id IN ('fiche-absente', 'fiche-reservee')`
    const absent = await runBatch("absent")
    assert.deepEqual([absent.absent, absent.remaining], [2, 0])
  } finally {
    await sql`DELETE FROM product_sheets WHERE product_id = ANY(${others}) AND reason = 'test'`
  }
})
