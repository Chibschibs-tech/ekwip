import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { test } from "node:test"
import { deflateRawSync } from "node:zlib"
import { compare, type Decision, type Input, type ListedOffer, type ShopProduct } from "../lib/admin/suppliers/compare"
import { KIND_IDS, OFFERS_PER_REQUEST, SUPPLIER_IDS, type Offer, type PriceRule, type SupplierId } from "../lib/admin/suppliers/model"
import { analyzeBook, analyzeSheet, guessDate, guessSeries, guessSupplier, priceReader, readAvailability, recognizeColumns } from "../lib/admin/suppliers/parse"
import { sellingPrice, variation } from "../lib/admin/suppliers/pricing"
import { cleanText, differsByRegion, normalizeReference } from "../lib/admin/suppliers/reference"
import * as schemas from "../lib/admin/suppliers/schemas"
import { FileError, readWorkbook } from "../lib/admin/suppliers/workbook"
import { bytes, diswayRows, joutechBook, toCsv, toXlsx, type Value } from "./exemples-fournisseurs"

// ---- Références

test("Référence : casse, espaces et ponctuation ignorés, signes utiles conservés", () => {
  const same = [["zq2f3ea  ", "ZQ2F3EA"], ["999-000123", "999 000123"], ["ZZ1234_A01/B", "zz1234a01b"], ["ab 12‑34", "AB12-34"], ["0099123456789", "99123456789"]]
  for (const [a, b] of same) assert.equal(normalizeReference(a), normalizeReference(b), a)
  const different = [["ZQ2F3EA#ABF", "ZQ2F3EA#ABU"], ["ZQ2F3EA#ABF", "ZQ2F3EA"], ["CAB-1.5", "CAB-15"], ["A9+", "A9"], ["00123", "123"]]
  for (const [a, b] of different) assert.notEqual(normalizeReference(a), normalizeReference(b), a)
  assert.equal(normalizeReference("- . /"), "")
  assert.ok(differsByRegion("ZQ2F3EA#ABF", "ZQ2F3EA") && differsByRegion("ZQ2F3EA", "ZQ2F3EAABF"))
  assert.ok(!differsByRegion("ZQ2F3EA#ABF", "ZQ2F3EA#ABU") && !differsByRegion("ZQ2F3EA", "ZQ2F3EA12") && !differsByRegion("M50", "M50EU"))
  assert.equal(cleanText("  a\u200B\u0007 b\n c ", 20), "a b c")
})

// ---- Prix

test("Prix d’une colonne : décimales françaises ou anglaises, jamais devinées", () => {
  const read = (column: Value[]) => column.map(cell => priceReader(column)(cell))
  assert.deepEqual(read(["1 234,50 DH", "1.234", "12,5", "2.000.000,00"]), [1234.5, 1234, 12.5, 2_000_000])
  assert.deepEqual(read(["1,234.50", "1,234", "12.5"]), [1234.5, 1234, 12.5])
  assert.deepEqual(read([1234.567, 0, -5, "NC", "n.c.", null, "Nous consulter", "=1+1", "12 €", "abc", 99_999_999]), [1234.57, "nc", "bad", "nc", "nc", "nc", "nc", "bad", "bad", "bad", "bad"])
  // Le point est une décimale ailleurs dans la colonne : « 1.234 » peut valoir 1,234 ou 1 234.
  assert.deepEqual(read(["12.50", "1.234"]), [12.5, "bad"])
})

const RULE: PriceRule = { coefficient: 1.5, categories: { "cat-b": 2 }, rounding: "none", threshold: 20 }
test("Prix de vente : coefficient, exception par catégorie, arrondi", () => {
  assert.equal(sellingPrice(100, null, RULE), 150)
  assert.equal(sellingPrice(100, "cat-b", RULE), 200)
  assert.equal(sellingPrice(33.33, null, { ...RULE, coefficient: 1.15 }), 38.33)
  assert.equal(sellingPrice(1.1, null, { ...RULE, coefficient: 1.15 }), 1.27) // 1,265 exactement
  assert.deepEqual((["1", "5", "10"] as const).map(rounding => sellingPrice(100.1, null, { ...RULE, rounding })), [151, 155, 160])
  assert.equal(sellingPrice(100, null, { ...RULE, rounding: "10" }), 150)
  assert.deepEqual([variation(100, 120), variation(null, 5), variation(0, 5), variation(300, 200)], [20, null, null, -33.3])
})

// ---- Colonnes et feuilles

test("Colonnes : Joutech, Disway et cas douteux", () => {
  assert.deepEqual(recognizeColumns(["Référence", "Désignation", "Prix Revendeur HT"]), { columns: { reference: 0, designation: 1, price: 2 }, problem: "", known: 3 })
  assert.deepEqual(recognizeColumns(diswayRows({ rows: 0 })[0]).columns, { designation: 0, reference: 1, availability: 2, listPrice: 3, price: 4, brand: 6 })
  assert.equal(recognizeColumns(["Réf. constructeur", "Référence", "Libellé", "Prix HT"]).columns.reference, 0)
  for (const header of [["Référence", "Désignation", "Prix public HT"], ["Référence", "Désignation", "Prix TTC"], ["Référence", "Désignation", "Prix net HT", "Prix remisé HT"], ["Désignation", "Prix HT"]]) {
    assert.notEqual(recognizeColumns(header).problem, "", header.join())
  }
})

test("Feuille Joutech : sous-titres, NC, références numériques, lignes fautives signalées", () => {
  const sheet = analyzeSheet({ name: "PC Portables ESSAI", rows: [
    [null, "ORDINATEURS PORTABLES ESSAI"], ["Référence", "Désignation", "Prix Revendeur HT"], ["SERIE 15"], ["ZQ2F3EA  ", "Portable A,  8 Go", 100.456], [9911377373272, "Portable B", "NC"],
    [null, null, null], ["GAMME PRO"], ["Référence", "Désignation", "Prix Revendeur HT"], [null, "Sans référence", 12], ["R-1", "Prix faux", "abc"], ["R-2", null, 40],
    [new Date(), "Date", 5], ["4,71E+12", "Tronquée", 5], ["=1+1", "Formule", 5], ["R-3", "@SUM(A1)", 5], ["-R-4", "- tiret normal", 5],
  ] })
  assert.equal(sheet.status, "read")
  assert.deepEqual(sheet.offers.map(o => [o.row, o.reference, o.price, o.issue, o.section]), [
    [4, "ZQ2F3EA", 100.46, null, "SERIE 15"], [5, "9911377373272", null, null, "SERIE 15"], [9, "", 12, "reference", "GAMME PRO"], [10, "R-1", null, "prix", "GAMME PRO"], [11, "R-2", 40, "designation", "GAMME PRO"],
    [12, "", 5, "reference-date", "GAMME PRO"], [13, "4,71E+12", 5, "reference-nombre", "GAMME PRO"], [14, "", null, "formule", "GAMME PRO"], [15, "R-3", null, "formule", "GAMME PRO"], [16, "-R-4", 5, null, "GAMME PRO"],
  ])
  assert.equal(sheet.offers[0].family, "ORDINATEURS PORTABLES ESSAI")
  assert.equal(analyzeSheet({ name: "ACCUEIL", rows: [[], [null, "Bienvenue"]] }).status, "ignored")
})

test("Colonnes choisies à la main : retenues pour toutes les feuilles du même format", () => {
  const rows = [["Code X", "Texte", "Montant 1", "Montant 2"], ["AA-11", "Produit", 10, 8], ["AA-12", "Autre", 20, 16]]
  const [unsure] = analyzeBook([{ name: "F", rows }])
  assert.equal(unsure.status, "unsure")
  const maps = { [unsure.signature]: { reference: 0, designation: 1, price: 3 } }
  assert.deepEqual(analyzeBook([{ name: "F", rows }, { name: "G", rows }], maps).map(sheet => sheet.offers.map(o => o.price)), [[8, 16], [8, 16]])
  assert.equal(analyzeSheet({ name: "F", rows }, { [unsure.signature]: {} }).status, "ignored")
})

test("Disponibilité, fournisseur, contenu et date de la liste", () => {
  assert.deepEqual(["Disponible", "En stock", "Indisponible", "Non disponible", "Rupture", "Sur commande", "", "0", "12"].map(readAvailability), [true, true, false, false, false, null, null, false, true])
  assert.equal(guessSupplier("TARIFS_REVENDEURS.xlsx", []), "joutech")
  assert.equal(guessSupplier("export disway.csv", []), "disway")
  assert.equal(guessSupplier("liste.xlsx", [{ name: "A", header: ["Référence", "Désignation", "Prix Revendeur HT"] }]), "joutech")
  assert.equal(guessSupplier("liste.xlsx", [{ name: "A", header: ["Référence"] }]), null)
  assert.deepEqual(["tarif consommables.xlsx", "Tarif MAC.xlsx", "Cameras.xlsx", "TARIFS_REVENDEURS.xlsx"].map(name => guessSeries(name, "joutech", [])), ["consommables", "apple", "cameras", "general"])
  const now = new Date("2026-12-27T10:00:00Z"), modified = new Date("2026-12-01T10:00:00Z")
  const dates = [["TARIF 15-12-2026.xlsx"], ["20261214_tarif.xlsx"], ["x.xlsx", "Tarif du 3 décembre 2026"], ["Tarif novembre 2026"], ["TARIF 15-12-2027.xlsx"], ["rien"]]
  assert.deepEqual(dates.map(texts => guessDate(texts, modified, now)), ["2026-12-15", "2026-12-14", "2026-12-03", "2026-11-01", "2026-12-01", "2026-12-01"])
})

// ---- Fichiers

test("Fichier Excel de 1 500 lignes : tout est lu, images et pages de garde ignorées", async () => {
  const book = analyzeBook(await readWorkbook("TARIFS_REVENDEURS.xlsx", bytes(await toXlsx(joutechBook()))))
  const offers = book.flatMap(sheet => sheet.offers)
  assert.deepEqual(book.filter(sheet => sheet.status === "ignored").map(sheet => sheet.name), ["ACCUEIL", "PC BUREAU"])
  assert.equal(offers.length, 1500)
  assert.equal(offers.filter(offer => offer.price === null).length, 36)
  assert.ok(offers.every(offer => offer.issue === null && offer.reference === offer.reference.trim()))
  assert.ok(schemas.newList.shape.offers.safeParse(offers.slice(0, OFFERS_PER_REQUEST)).success)
})

test("CSV Disway : point-virgule ou virgule, UTF-8 ou Windows-1252, titre avant les colonnes", async () => {
  const rows = diswayRows({ rows: 30 }), read = async (content: Buffer | string) => analyzeBook(await readWorkbook("disway.csv", bytes(content)))[0]
  const expected = (await read(toCsv(rows))).offers
  assert.equal(expected.length, 30)
  assert.equal(expected[8].available, false)
  assert.ok(expected.every(offer => offer.price! < offer.listPrice! && offer.brand))
  assert.deepEqual((await read(toCsv(rows, ","))).offers, expected)
  assert.deepEqual((await read(Buffer.from(toCsv(rows), "latin1"))).offers, expected)
  assert.equal((await read("Tarif revendeur, décembre\r\n" + toCsv(rows))).offers.length, 30)
  // Intitulés inconnus et désignations pleines de virgules : le point-virgule reste le séparateur.
  const unknown = await read(toCsv([["Code interne", "Texte", "Montant"], ...rows.slice(1).map(row => [row[1], row[0] + ", a, b, c, 3,5 GHz", row[4]])]))
  assert.deepEqual([unknown.status, unknown.header], ["unsure", ["Code interne", "Texte", "Montant"]])
})

const zip = (name: string, content: Buffer, method = 8) => {
  const packed = method ? deflateRawSync(content) : content, path = Buffer.from(name)
  const local = Buffer.alloc(30), central = Buffer.alloc(46), end = Buffer.alloc(22)
  local.writeUInt32LE(0x04034b50); local.writeUInt16LE(method, 8); local.writeUInt32LE(packed.length, 18); local.writeUInt32LE(100, 22); local.writeUInt16LE(path.length, 26)
  central.writeUInt32LE(0x02014b50); central.writeUInt16LE(method, 10); central.writeUInt32LE(packed.length, 20); central.writeUInt32LE(100, 24); central.writeUInt16LE(path.length, 28)
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(1, 8); end.writeUInt16LE(1, 10); end.writeUInt32LE(46 + path.length, 12); end.writeUInt32LE(30 + path.length + packed.length, 16)
  return Buffer.concat([local, path, packed, central, path, end])
}

test("Fichiers refusés : type, archive piégée, cellules très éloignées, trop de lignes", async () => {
  const refuse = (name: string, content: Buffer | string, reason: RegExp) => assert.rejects(readWorkbook(name, bytes(content)), (error: Error) => error instanceof FileError && reason.test(error.message), name)
  await refuse("vide.xlsx", "", /vide/)
  await refuse("page.xlsx", "<html>", /non reconnu/)
  await refuse("macro.xlsm", await toXlsx(joutechBook({ rows: 3 })), /non reconnu/)
  await refuse("ancien.xls", Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1]), /Ancien format/)
  await refuse("protege.xlsx", Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1]), /mot de passe/)
  await refuse("binaire.csv", Buffer.from([65, 0, 66]), /CSV/)
  await refuse("lourd.xlsx", Buffer.alloc(20 * 1024 * 1024 + 1), /trop lourd/)
  await refuse("coupe.xlsx", (await toXlsx(joutechBook({ rows: 30 }))).subarray(0, 900), /abîmé/)
  // 300 Ko qui deviennent 300 Mo, alors que l’archive annonce 100 octets.
  await refuse("bombe.xlsx", zip("xl/worksheets/sheet1.xml", Buffer.alloc(300 * 1024 * 1024, 32)), /anormalement volumineux/)
  await refuse("loin.xlsx", zip("xl/worksheets/sheet1.xml", Buffer.from('<row r="900000"><c r="XFD900000" t="str"><v>1</v></c></row>')), /très loin/)
  await refuse("lignes.csv", "Référence;Désignation;Prix HT\n" + "A1;B;1\n".repeat(20_001), /Trop de lignes/)
})

// ---- Comparaison

let line = 0
const listed = (supplier: SupplierId, reference: string, price: number | null, extra: Partial<ListedOffer> = {}): ListedOffer => ({
  ref: `${supplier}:${++line}`, supplier, key: normalizeReference(reference), date: "2026-12-01", sheet: "Feuille", row: line, reference, designation: "Désignation " + reference, brand: null, family: null, section: null,
  price, listPrice: null, availability: null, available: null, issue: null, ...extra,
})
/** Produit dont le prix suit la règle, sauf mention contraire. */
const shop = (reference: string, cost: number, extra: Partial<ShopProduct> = {}): ShopProduct => {
  const price = extra.price ?? sellingPrice(cost, extra.categoryId ?? null, RULE)
  return { id: "p-" + reference, sku: "SKU-" + reference, name: "Produit " + reference, text: "Produit " + reference, reference, status: "active", categoryId: null, brandId: null, price, cost, stock: 10,
    locked: false, expectedPrice: sellingPrice(cost, extra.categoryId ?? null, RULE), stockBefore: null, ...extra }
}
const run = (input: Partial<Input>) => {
  const items = compare({ products: [], offers: [], links: [], rule: RULE, decisions: new Map(), categories: [], brands: [], ...input })
  return { items, find: (key: string) => { const item = items.find(found => found.key === key || found.productId === "p-" + key); assert.ok(item, key); return item } }
}

test("Priorité : prix Joutech, Disway en alternative, Disway seul si nécessaire", () => {
  const { find } = run({ products: ["A1", "B2", "C3", "D4", "E5"].map(ref => shop(ref, 100)), offers: [
    listed("disway", "a1 ", 90), listed("joutech", "A-1", 110), listed("disway", "B2", 95), listed("joutech", "C3", null), listed("disway", "C3", 105),
    listed("joutech", "D4", null), listed("joutech", "E5", 100), listed("disway", "E5", 100, { available: false, availability: "Rupture" }),
  ] })
  assert.deepEqual([find("A1").kind, find("A1").supplier, find("A1").newCost, find("A1").newPrice, find("A1").cheaper, find("A1").offers.length, find("A1").selected], ["hausse", "joutech", 110, 165, 20, 2, true])
  assert.deepEqual([find("B2").kind, find("B2").supplier, find("B2").newPrice, find("B2").reasons], ["baisse", "disway", 142.5, ["seul-disway"]])
  assert.deepEqual([find("C3").supplier, find("C3").newCost, find("C3").reasons], ["disway", 105, ["nc-prioritaire"]])
  assert.deepEqual([find("D4").kind, find("D4").newPrice, find("D4").selectable], ["nc", 150, false])
  assert.deepEqual([find("E5").kind, find("E5").selected], ["inchange", false])
})

test("Le propriétaire peut préférer Disway pour une ligne", () => {
  const offers = [listed("joutech", "A1", 110), listed("disway", "A1", 90)]
  const { find } = run({ products: [shop("A1", 100)], offers, decisions: new Map([["p-A1", { offer: offers[1].ref }]]) })
  assert.deepEqual([find("A1").supplier, find("A1").newPrice, find("A1").reasons, find("A1").cheaper], ["disway", 135, ["choix"], null])
})

test("Écarts : le seuil est inclus, l’accord explicite tombe si la proposition change", () => {
  const products = [shop("A1", 100), shop("B2", 100), shop("C3", 100)], offers = [listed("joutech", "A1", 120), listed("joutech", "B2", 119.9), listed("joutech", "C3", 60)]
  const { find } = run({ products, offers })
  assert.deepEqual(["A1", "B2", "C3"].map(ref => [find(ref).kind, find(ref).selected]), [["ecart", false], ["hausse", true], ["ecart", false]])
  const agreed = (price: number): Map<string, Decision> => new Map([["p-A1", { selected: true, kind: "ecart", price }]])
  assert.equal(run({ products, offers, decisions: agreed(180) }).find("A1").selected, true)
  assert.equal(run({ products, offers, decisions: agreed(175) }).find("A1").selected, false)
  assert.equal(run({ products, offers, rule: { ...RULE, threshold: 50 } }).find("A1").kind, "hausse")
})

test("Prix saisi à la main : retenu ; prix verrouillé : seul l’achat change", () => {
  const { find } = run({
    products: [shop("A1", 100, { price: 199 }), shop("B2", 100, { price: 199, locked: true }), shop("C3", 100, { price: 130, locked: true }), shop("D4", 100, { locked: true })],
    offers: [listed("joutech", "A1", 105), listed("joutech", "B2", 105), listed("joutech", "C3", 131), listed("joutech", "D4", 100)],
  })
  assert.deepEqual([find("A1").kind, find("A1").selected, find("A1").newPrice], ["manuel", false, 157.5])
  assert.deepEqual([find("B2").kind, find("B2").selected, find("B2").newCost, find("B2").newPrice], ["verrouille", true, 105, 199])
  assert.deepEqual([find("C3").kind, find("C3").selected, find("C3").reasons], ["ecart", false, ["perte"]])
  assert.deepEqual([find("D4").kind, find("D4").selectable], ["verrouille", false])
})

test("Doublons : même prix sans effet, prix différents à trancher, liste récente prioritaire", () => {
  const products = ["A1", "B2", "C3"].map(ref => shop(ref, 100))
  const offers = [listed("joutech", "A1", 105), listed("joutech", "A1", 105), listed("joutech", "B2", 105), listed("joutech", "B2", 111), listed("disway", "B2", 90), listed("joutech", "C3", 105), listed("joutech", "C3", 108, { date: "2026-12-20" })]
  const { find } = run({ products, offers })
  assert.deepEqual([find("A1").kind, find("A1").reasons], ["hausse", ["doublon-identique"]])
  assert.deepEqual([find("B2").kind, find("B2").selectable, find("B2").newPrice], ["doublon", false, 150])
  assert.equal(find("C3").newCost, 108)
  assert.deepEqual([run({ products, offers, decisions: new Map([["p-B2", { offer: offers[3].ref }]]) }).find("B2")].map(item => [item.kind, item.newCost, item.selected]), [["hausse", 111, true]])
})

test("Absents, ruptures et retours : jamais de suppression, jamais coché d’office", () => {
  const { find } = run({
    products: [shop("A1", 100), shop("B2", 100, { stock: 0 }), shop("C3", 100), shop("D4", 100, { stock: 0, stockBefore: 10 }), shop("E5", 100, { stock: 0 }), shop("F6", 100, { status: "archived" })],
    offers: [listed("disway", "C3", 100, { available: false }), listed("joutech", "D4", 100), listed("joutech", "E5", 100)],
  })
  assert.deepEqual([find("A1").kind, find("A1").newStock, find("A1").newPrice, find("A1").selected, find("A1").selectable], ["absent", 0, 150, false, true])
  assert.deepEqual([find("B2").kind, find("B2").reasons], ["inchange", ["deja-indisponible"]])
  assert.deepEqual([find("C3").kind, find("C3").newStock, find("C3").newPrice, find("C3").reasons], ["absent", 0, 150, ["seul-disway", "rupture"]])
  assert.deepEqual([find("D4").kind, find("D4").newStock, find("D4").selected], ["retour", 10, true])
  assert.equal(find("E5").kind, "inchange") // stock mis à zéro à la main : respecté
  assert.deepEqual([find("F6").kind, find("F6").reasons], ["inchange", ["archive"]])
})

test("Nouveaux produits : catégorie d’après la feuille, marque d’après le nom, jamais cochés", () => {
  const categories = [{ id: "cat-l", name: "Ordinateurs portables", slug: "ordinateurs-portables" }, { id: "cat-a", name: "Accessoires", slug: "accessoires" }, { id: "cat-x", name: "Autre", slug: "autre" }]
  const brands = [{ id: "b-hp", name: "HP", slug: "hp" }, { id: "b-dell", name: "Dell", slug: "dell" }]
  const products = ["A1", "B2", "C3"].map(ref => shop(ref, 100, { categoryId: "cat-x" }))
  const { find } = run({ products, categories, brands, offers: [
    ...["A1", "B2", "C3"].map(ref => listed("joutech", ref, 100, { sheet: "Divers" })), listed("joutech", "N1", 50, { sheet: "Divers", designation: "Objet, noir" }),
    listed("joutech", "N2", 50, { sheet: "PC Portables DELL", designation: "Latitude 1, 8 Go" }), listed("joutech", "N3", 50, { sheet: "PC Portables DELL", designation: "HP sac à dos 15,6 pouces" }),
    listed("joutech", "N4", 50, { designation: "", issue: "designation" }), listed("joutech", "", 50, { issue: "reference" }), listed("joutech", "N5", null),
  ] })
  assert.deepEqual([find("new:N1").categoryId, find("new:N1").brandId, find("new:N1").name, find("new:N1").selected, find("new:N1").newPrice, find("new:N1").slug], ["cat-x", null, "Objet", false, 75, "objet"])
  assert.deepEqual([find("new:N2").categoryId, find("new:N2").brandId], ["cat-l", "b-dell"])
  assert.deepEqual([find("new:N3").categoryId, find("new:N3").brandId], ["cat-a", "b-hp"])
  assert.deepEqual([find("new:N4").kind, find("new:N5").kind], ["illisible", "nc"])
  assert.equal(run({ offers: [listed("joutech", "", 50, { issue: "reference" })] }).items[0].kind, "illisible")
})

test("Ressemblances : proposées, jamais appliquées seules, réponse retenue", () => {
  const products = [shop("ZQ2F3EA", 100), shop("ZZ-8841", 100, { text: "Routeur Essai Nova X20 double bande 4 ports" }), shop("KK-1", 100, { text: "Routeur Essai Nova X30 double bande 4 ports" }), shop("YY7788AB", 100)]
  const offers = [listed("disway", "ZQ2F3EA#ABF", 80), listed("joutech", "AUTRE-9", 95, { designation: "Routeur Essai Nova X20 double bande 4 ports" }), listed("disway", "INT-5521", 70, { designation: "Écran Essai YY7788AB 24 pouces" })]
  const { items, find } = run({ products, offers })
  assert.deepEqual(items.filter(item => item.kind === "rapprochement").map(item => [item.key, item.productId, item.reasons[0], item.selected]).sort(), [
    ["link:AUTRE9", "p-ZZ-8841", "nom", false], ["link:INT5521", "p-YY7788AB", "contenue", false], ["link:ZQ2F3EA#ABF", "p-ZQ2F3EA", "suffixe", false]])
  const waiting = items.find(item => item.key === "p-ZQ2F3EA")!
  assert.deepEqual([waiting.kind, waiting.selectable, waiting.newPrice, waiting.reasons], ["absent", false, 150, ["a-rapprocher"]])
  assert.equal(find("KK-1").kind, "absent") // X30 n’est pas X20

  const link = (same: boolean) => [{ supplier: "disway", key: "ZQ2F3EA#ABF", productId: "p-ZQ2F3EA", same }]
  const yes = run({ products, offers, links: link(true) }).find("ZQ2F3EA"), no = run({ products, offers, links: link(false) })
  assert.deepEqual([yes.kind, yes.newCost, yes.reasons], ["ecart", 80, ["seul-disway", "lien"]])
  assert.deepEqual([no.find("ZQ2F3EA").kind, no.find("ZQ2F3EA").selectable, no.find("new:ZQ2F3EA#ABF").kind], ["absent", true, "nouveau"])
})

test("Deux produits de la boutique avec la même référence suivent le même prix", () => {
  const { items } = run({ products: [shop("A1", 100), { ...shop("A1", 100), id: "p-bis" }], offers: [listed("joutech", "A1", 105)] })
  assert.deepEqual(items.map(item => [item.kind, item.newPrice, item.reasons]), [["hausse", 157.5, ["partage"]], ["hausse", 157.5, ["partage"]]])
})

test("Changer le coefficient propose de nouveaux prix sans attendre une nouvelle liste", () => {
  const { find } = run({ products: [shop("A1", 100)], offers: [listed("joutech", "A1", 100)], rule: { ...RULE, coefficient: 1.6 } })
  assert.deepEqual([find("A1").kind, find("A1").newPrice, find("A1").reasons], ["hausse", 160, ["coefficient"]])
})

test("Toutes les lignes d’une liste se retrouvent à l’écran, une seule fois", async () => {
  const offers = analyzeBook(await readWorkbook("t.xlsx", bytes(await toXlsx(joutechBook())))).flatMap(sheet => sheet.offers)
    .map((offer: Offer, index): ListedOffer => ({ ...offer, ref: "l:" + index, supplier: "joutech", key: normalizeReference(offer.reference), date: "2026-12-01" }))
  const { items } = run({ offers, products: offers.slice(0, 400).filter(offer => offer.price).map(offer => shop(offer.reference, offer.price!)) })
  const shown = items.flatMap(item => item.offers)
  assert.deepEqual([shown.length, new Set(shown).size, new Set(items.map(item => item.key)).size], [1500, 1500, items.length])
  assert.ok(items.filter(item => item.productId).every(item => item.kind === "inchange"))
  assert.deepEqual(items.map(item => KIND_IDS.indexOf(item.kind)), items.map(item => KIND_IDS.indexOf(item.kind)).toSorted((a, b) => a - b))
})

test("Réglages et envois : valeurs absurdes refusées", () => {
  const good = { coefficient: "1,2".replace(",", "."), categories: {}, rounding: "none", threshold: 20 }
  assert.equal(schemas.settings.parse(good).coefficient, 1.2)
  for (const bad of [{ coefficient: 0.9 }, { coefficient: 11 }, { threshold: 0 }, { rounding: "7" }, { categories: { a: 0 } }]) assert.equal(schemas.settings.safeParse({ ...good, ...bad }).success, false)
  const offers = [{ sheet: "F", row: 1, reference: "A1", designation: "B", brand: null, family: null, section: null, price: 5, listPrice: null, availability: null, available: null, issue: null }]
  const list = { supplier: "joutech", series: "general", fileName: "a.xlsx", fileHash: "0".repeat(64), date: "2026-12-01", total: 1, stats: { sheets: 1, ignored: 0 }, offers }
  assert.ok(schemas.newList.safeParse(list).success)
  for (const bad of [{ supplier: "autre" }, { series: "toString" }, { date: "2999-01-01" }, { total: 20_001 }, { offers: [{ ...offers[0], price: -1 }] }, { offers: [{ ...offers[0], price: Infinity }] }]) assert.equal(schemas.newList.safeParse({ ...list, ...bad }).success, false, JSON.stringify(bad))
  assert.deepEqual(SUPPLIER_IDS, ["joutech", "disway"])
})

test("Rien de ce qui touche aux fournisseurs n’est lu hors de l’administration", () => {
  const root = join(import.meta.dirname, ".."), files = ["app", "components", "lib", "vitrine", "proxy.ts"].flatMap(entry =>
    entry.endsWith(".ts") ? [entry] : readdirSync(join(root, entry), { recursive: true, encoding: "utf8" }).map(path => join(entry, path)).filter(path => /\.(ts|tsx|mjs)$/.test(path)))
  const inside = /^(app\/(api\/)?admin|components\/admin|lib\/admin)\//
  const leaks = files.filter(path => !inside.test(path) && /suppliers|supplier_[a-z]|joutech|disway/.test(readFileSync(join(root, path), "utf8")))
  assert.deepEqual([files.length > 100, leaks], [true, []])
})
