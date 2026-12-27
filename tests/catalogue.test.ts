import assert from "node:assert/strict"
import { test } from "node:test"
import { parseCsv } from "../components/admin/sheet"
import { parseAmount, readSheetRow } from "../lib/admin/products"
import { banner, brand, product } from "../lib/admin/schemas"
import { rentoFamily, rentoRequest } from "../lib/catalogue/rento"
import { facetsFrom, readFilters, searchCatalogue, toQuery } from "../lib/catalogue/search"
import { highlights, readSpecs } from "../lib/catalogue/specs"
import { publicImage, type Catalogue, type ProductDetail } from "../lib/catalogue/store"
import { describeProduct, searchable, splitDesignation } from "../lib/catalogue/text"
import { computeTotals, formatPrice, withVat } from "../lib/commerce"

const LAPTOP = "HP Laptop 15-fd0482nk : Intel® Core™ i7-1355U (jusqu’à 5,00 GHz, 10 cœurs), 16 Go RAM DDR4-3200 MHz (2 x 8 Go), 1 To SSD PCIe® NVMe™ M.2, 15,6 pouces FHD\n\nRéférence fournisseur: B4LL2EA"

test("La référence du fournisseur n’est jamais affichée", () => {
  const text = describeProduct("HP Laptop 15-fd0482nk : Intel® Core™ i7-1355U (jusqu’à 5", LAPTOP)
  assert.doesNotMatch(JSON.stringify({ ...text, reference: undefined }), /fournisseur|B4LL2EA/i)
  assert.equal(text.reference, "B4LL2EA")
})

test("Le nom coupé à la première virgule est rétabli, le reste devient des caractéristiques", () => {
  const text = describeProduct("HP Laptop 15-fd0482nk : Intel® Core™ i7-1355U (jusqu’à 5", LAPTOP)
  assert.equal(text.name, "HP Laptop 15-fd0482nk : Intel® Core™ i7-1355U")
  assert.deepEqual(text.specs, ["jusqu’à 5,00 GHz, 10 cœurs", "16 Go RAM DDR4-3200 MHz (2 x 8 Go)", "1 To SSD PCIe® NVMe™ M.2", "15,6 pouces FHD"])
  assert.equal(describeProduct("HP 15", 'HP 15,6 " Backpack Black\n\nRéférence fournisseur: X').name, 'HP 15,6 " Backpack Black')
})

test("Un nom et une description saisis à la main sont respectés", () => {
  const text = describeProduct("Station de travail", "Pour les bureaux d’études. Livrée configurée.\n\nGarantie à préciser.")
  assert.equal(text.name, "Station de travail")
  assert.deepEqual(text.paragraphs, ["Pour les bureaux d’études. Livrée configurée.", "Garantie à préciser."])
})

test("Découpe : parenthèses, décimales et parenthèse oubliée", () => {
  assert.deepEqual(splitDesignation("A (1, 2), 3,5 Go; HDMI"), ["A (1, 2)", "3,5 Go", "HDMI"])
  assert.deepEqual(splitDesignation("Écran (24 pouces, IPS"), ["Écran 24 pouces", "IPS"])
})

test("Points clés : seulement ce qui figure dans la désignation", () => {
  const shown = (name: string, description = "", stored = {}) => {
    const product = { name, description, category: "cat-laptops" }
    return highlights(product, { ...readSpecs(product), ...stored } as Record<string, string>)
  }
  assert.deepEqual(shown("HP Laptop", LAPTOP), ["Core i7-1355U", "16 Go de RAM", "1 To SSD", "15,6 pouces"])
  assert.deepEqual(shown("HP Laptop", LAPTOP, { "attr-processor": "Intel Core i5", "attr-ram": "32 Go" }), ["Intel Core i5", "32 Go de RAM", "1 To SSD", "15,6 pouces"])
  assert.deepEqual(shown("Souris sans fil"), [])
})

test("Images : photo intégrée servie par /media, visuels provisoires et adresses douteuses ignorés", () => {
  assert.equal(publicImage("data:image/webp;base64,AAAA", "/media/x"), "/media/x")
  assert.equal(publicImage("https://exemple.com/a.jpg", "/m"), "https://exemple.com/a.jpg")
  for (const value of ["/placeholder.svg?height=1", "/images/macbook-pro.png", "javascript:alert(1)", "//exemple.com/a.png", "", null]) assert.equal(publicImage(value, "/m"), null)
})

const entry = (name: string, brandName: string, price: number, extra: Partial<ProductDetail> = {}) => ({
  updatedAt: new Date(0), index: searchable(name, brandName), facets: {},
  detail: { id: name, slug: name, name, sku: name, price, compareAt: null, image: null, orderable: true, featured: false, highlights: [], specs: [], paragraphs: [], images: [], attributes: [],
    category: { name: "Écrans", slug: "ecrans" }, brand: { name: brandName, slug: brandName.toLowerCase() }, ...extra } as ProductDetail,
})
const catalogue = { entries: [entry("Écran 27 pouces", "Dell", 2000), entry("Imprimante", "HP", 900), entry("Écran 24 pouces", "HP", 1200, { compareAt: 1500 })], bySlug: new Map(), facets: facetsFrom(), categories: [], brands: [] } as Catalogue

test("Recherche sans accent, filtres, tri et décompte par marque", () => {
  const search = (query: Record<string, string>) => searchCatalogue(catalogue, readFilters(query))
  assert.equal(search({ q: "ECRAN pouces" }).total, 2)
  assert.deepEqual(search({ q: "écran", marque: "hp" }).products.map(p => p.name), ["Écran 24 pouces"])
  assert.equal(search({ q: "écran", marque: "hp" }).groups[0].values.length, 2)
  assert.deepEqual(search({ tri: "prix-croissant" }).products.map(p => p.price), [900, 1200, 2000])
  assert.equal(search({ min: "1000", max: "1500" }).total, 1)
  assert.equal(search({ filter: "promotions" }).total, 1)
  assert.equal(search({ page: "99" }).page, 1)
})

test("Filtres : anciens liens compris, valeurs absurdes ignorées", () => {
  const filters = readFilters({ search: "hp", tri: "toString", min: "-5", max: "abc", page: "-2" })
  assert.deepEqual([filters.q, filters.sort, filters.min, filters.max, filters.page], ["hp", "selection", null, null, 1])
  assert.equal(toQuery(filters, { page: 3 }), "?q=hp&page=3")
})

test("Totaux au centime, livraison offerte au seuil", () => {
  assert.deepEqual(computeTotals([{ price: 0.1, quantity: 3 }]), { subtotal: 0.3, vat: 0.06, shipping: 50, total: 50.36 })
  assert.deepEqual(computeTotals([{ price: 1000, quantity: 1 }]), { subtotal: 1000, vat: 200, shipping: 0, total: 1200 })
  assert.deepEqual(computeTotals([]), { subtotal: 0, vat: 0, shipping: 0, total: 0 })
  assert.equal(withVat(5232.3), 6278.76)
  assert.equal(formatPrice(1234.5), "1\u00a0234,50\u00a0DH")
})

test("Import : montants français ou anglais, colonnes absentes ignorées", () => {
  for (const [text, value] of [["1 234,50 DH", 1234.5], ["1.234,50", 1234.5], ["1,234.50", 1234.5], ["8014.3", 8014.3], ["gratuit", null], ["", null]] as const) assert.equal(parseAmount(text), value, text)
  assert.deepEqual(readSheetRow({ "SKU": " A1 ", "Prix d'achat HT": 80, "Prix HT": "", "Inconnue": "x", "Désignation": "Écran" }), { sku: "A1", costPrice: "80", name: "Écran" })
})

test("CSV : séparateur, guillemets, retour à la ligne dans une cellule", () => {
  assert.deepEqual(parseCsv('\uFEFFSKU;Nom\r\nA1;"Écran 27"";\nnoir"\r\n\r\n'), [["SKU", "Nom"], ["A1", 'Écran 27";\nnoir']])
  assert.deepEqual(parseCsv("SKU,Nom\nA1,Souris"), [["SKU", "Nom"], ["A1", "Souris"]])
})

test("Administration : les contenus dangereux sont refusés", () => {
  const base = { name: "Écran 27", sku: "E27", productType: "sale", price: "1000" }
  assert.equal(product.parse(base).slug, "ecran-27")
  assert.equal(product.parse({ ...base, categoryId: "" }).categoryId, null)
  for (const bad of [{ price: 0 }, { price: "abc" }, { images: ["data:image/svg+xml;base64,AAAA"] }, { images: ["javascript:alert(1)"] }, { stockQuantity: -1 }]) assert.equal(product.safeParse({ ...base, ...bad }).success, false)
  assert.equal(banner.safeParse({ title: "A", image: "/a.jpg", link: "javascript:alert(1)" }).success, false)
  assert.equal(brand.safeParse({ name: "A", website: "http://exemple.com" }).success, false)
})

test("Location Rento : proposée selon le produit réel, pas selon sa seule catégorie", () => {
  const family = (name: string, category: string, price = 3000) => rentoFamily({ name, category, price })
  assert.equal(family("HP 250 G10 intel core i5-1334U", "Ordinateurs portables"), 0)
  assert.equal(family("SAMSUNG Smartphone A56 6", "Multimédia"), 1)
  assert.equal(family("SAMSUNG TAB A9+ 5G 11\"", "Multimédia"), 1)
  assert.equal(family("Lenovo ThinkVision S27i-30 27'' Moniteur", "Ordinateurs de bureau"), 2)
  assert.equal(family("EPSON ECOTANK L3250 A4 à réservoir d’encre multifonction", "Imprimantes"), 3)
  assert.equal(family("HP multifonction Jet d’encre HP DeskJet Plus Ink Advantage 6075", "Imprimantes"), 3)
  for (const [name, category] of [["EPSON 103 ECOTANK BLACK INK BOTTLE", "Imprimantes"], ["CANON TONER BLACK CRG 057", "Imprimantes"],
    ["HP SCANNER SCANJET PRO 3000 S4", "Imprimantes"], ["EPSON EB-FH52 3LCD", "Imprimantes"], ["DELL ECOLOOP URBAN BACKPACK", "Ordinateurs portables"],
    ["DELL Pro Dock - WD25", "Ordinateurs portables"], ["PALIT VGA GTX1660TI", "Écrans et moniteurs"], ["LEADER 55'' LED 4K UHD TV", "Multimédia"],
    ["CISCO Switch 24 ports", "Réseau"], ["DELL PowerEdge T150", "Serveurs"]]) assert.equal(family(name, category), null, name)
  assert.equal(family("HP Laser 107a", "Imprimantes", 900), null)
})

test("Location Rento : demande préremplie, longueur bornée", () => {
  const items = Array.from({ length: 30 }, (_, i) => ({ name: "Produit " + i + " " + "x".repeat(200), sku: "EK-" + i, quantity: 2 }))
  const query = new URLSearchParams(rentoRequest(items).split("?")[1])
  assert.equal(query.get("sujet"), "rento")
  assert.equal(query.getAll("materiel").length, 13)
  assert.equal(query.getAll("materiel")[12], "36 autres équipements de mon panier")
  assert.ok(rentoRequest(items).length < 2500)
})

test("Filtre location : conservé dans l’adresse et appliqué", () => {
  const some = { ...catalogue, entries: [entry("Portable", "HP", 5000, { rentable: true }), entry("Câble", "HP", 90, { rentable: false })] } as Catalogue
  const filters = readFilters({ location: "1" })
  assert.equal(toQuery(filters), "?location=1")
  assert.deepEqual(searchCatalogue(some, filters).products.map(p => p.name), ["Portable"])
  assert.equal(searchCatalogue(some, readFilters({})).rentable, 1)
})
