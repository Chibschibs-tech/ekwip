import assert from "node:assert/strict"
import { test } from "node:test"
import type { PublicBanner } from "../lib/admin/taxonomy"
import { banner } from "../lib/admin/schemas"
import { ALL_PRODUCTS, listAddress } from "../lib/catalogue/address"
import { photosFirst, readFilters, searchCatalogue } from "../lib/catalogue/search"
import type { Catalogue, ProductDetail } from "../lib/catalogue/store"
import { linkedProduct, railsFrom, slidesFrom, varied } from "../lib/catalogue/storefront"

const product = (id: string, changes: Partial<ProductDetail> = {}): ProductDetail => ({
  id, slug: "p-" + id, name: "Produit " + id, sku: "SKU-" + id, price: 1000, compareAt: null, image: null, orderable: true, rentable: true, featured: false,
  highlights: [], category: { name: "Portables", slug: "portables" }, brand: { name: "HP", slug: "hp" }, specs: [], paragraphs: [], images: [], attributes: [], ...changes,
})
const catalogue = (products: ProductDetail[]): Catalogue => {
  const entries = products.map(detail => ({ detail, index: "", facets: {}, updatedAt: new Date(0) }))
  return { entries, bySlug: new Map(entries.map(entry => [entry.detail.slug, entry])), facets: [], brands: [],
    categories: [{ id: "c1", name: "Portables", slug: "portables", description: null, image: null, order: 0, count: products.filter(p => p.category?.slug === "portables").length }] }
}
const slide = (id: string, changes: Partial<PublicBanner> = {}): PublicBanner => ({ id, title: "Offre " + id, description: null, image: "/image.webp", mobileImage: null, link: null, buttonText: null, endDate: null, ...changes })
const names = { rentalName: "Rento" }

test("Slides : celles de l’administration d’abord, celles d’origine complètent jusqu’à trois", () => {
  const shop = catalogue([product("1")])
  assert.deepEqual(slidesFrom([], shop, names).map(s => s.id), ["materiel", "location", "devis"])
  assert.deepEqual(slidesFrom([slide("a")], shop, names).map(s => s.id), ["a", "materiel", "location"])
  assert.deepEqual(slidesFrom(["a", "b", "c", "d"].map(id => slide(id)), shop, names).map(s => s.id), ["a", "b", "c", "d"])
  assert.equal(slidesFrom("abcdefgh".split("").map(id => slide(id)), shop, names).length, 6)
  assert.doesNotMatch(JSON.stringify(slidesFrom([], catalogue([product("1", { rentable: false })]), names)), /location/)
})

test("Slide produit : prix du catalogue, retirée avec le produit", () => {
  const shop = catalogue([product("1", { price: 900, compareAt: 1000, image: "/media/x" })])
  const [own] = slidesFrom([slide("a", { image: null, link: "/boutique/produit/p-1" })], shop, names)
  assert.deepEqual([own.kind, own.product?.price, own.product?.compareAt, own.action], ["produit", 900, 1000, "Voir le produit"])
  assert.ok(!slidesFrom([slide("a", { link: "/boutique/produit/disparu" })], shop, names).some(s => s.id === "a"))
  assert.ok(!slidesFrom([slide("a", { image: null })], shop, names).some(s => s.id === "a"))
  assert.match(slidesFrom([slide("a", { endDate: "2027-01-31T23:59:59+01:00" })], shop, names)[0].until!, /31 janvier 2027/)
})

test("Lien vers un produit : reconnu seulement sur la boutique Ekwip", () => {
  assert.equal(linkedProduct("/boutique/produit/hp-460?x=1"), "hp-460")
  assert.equal(linkedProduct("https://ekwip.ma/boutique/produit/hp-460"), "hp-460")
  for (const link of [null, "", "/boutique/imprimantes", "https://exemple.com/boutique/produit/hp", "/boutique/produit/%E0%A4%A"]) assert.equal(linkedProduct(link), null)
})

test("Administration : une slide sans image doit désigner un produit", () => {
  const base = { title: "Titre", position: "boutique" }
  assert.equal(banner.safeParse({ ...base, image: "" }).success, false)
  assert.equal(banner.safeParse({ ...base, image: "", link: "/boutique/imprimantes" }).success, false)
  assert.ok(banner.safeParse({ ...base, image: "", link: "/boutique/produit/hp-460" }).success)
  assert.ok(banner.safeParse({ ...base, image: "/image.webp" }).success)
  assert.equal(banner.safeParse({ ...base, image: "javascript:alert(1)" }).success, false)
})

test("Rangées : marques alternées, équipements avant accessoires, sans doublon de nom", () => {
  const list = [product("1"), product("2"), product("3"), product("4", { name: "Produit 1" }), product("5", { brand: { name: "Dell", slug: "dell" } }), product("6", { rentable: false, brand: { name: "Sac", slug: "sac" } })]
  assert.deepEqual(varied(list, 4).map(p => p.id), ["1", "5", "2", "3"])
  assert.deepEqual(varied(list, 2).map(p => p.brand?.slug), ["hp", "dell"])
  assert.deepEqual(varied([], 5), [])
  // Un même modèle n’occupe pas toute la rangée : ses variantes ne servent qu’à la compléter.
  const phones = ["A17, 128 Go, noir", "A17, 128 Go, gris", "A17, 256 Go", "S25, 256 Go"].map((name, index) => product(String(index), { name }))
  assert.deepEqual(varied(phones, 2).map(p => p.name), ["A17, 128 Go, noir", "S25, 256 Go"])
  assert.equal(varied(phones, 4).length, 4)
  assert.equal(varied([product("1"), product("2", { image: "/photo" })], 1)[0].id, "2")
  const dell = { brand: { name: "Dell", slug: "dell" } }
  assert.deepEqual(varied([product("1"), product("2", { image: "/photo" }), product("3", { image: "/photo" }), product("4", dell)], 2).map(p => p.id), ["2", "3"], "une marque sans photo ne prend pas la place")
})

test("Accueil de la boutique : promotions affichées seulement s’il y en a", () => {
  const five = ["1", "2", "3", "4", "5"].map(id => product(id))
  assert.deepEqual(railsFrom(catalogue(five)).map(rail => rail.id), ["portables"])
  assert.deepEqual(railsFrom(catalogue([...five, product("6", { compareAt: 1200 })])).map(rail => rail.id), ["promotions", "portables"])
})

test("Sans critère, la liste de la boutique garde sa propre adresse", () => {
  assert.equal(listAddress("/boutique", ""), ALL_PRODUCTS)
  assert.equal(listAddress("/boutique", "?q=hp"), "/boutique?q=hp")
  assert.equal(listAddress("/boutique/imprimantes", ""), "/boutique/imprimantes")
})

test("Listes : les produits sans photo en fin de catégorie, sans mélanger les catégories", () => {
  const photo = { image: "/photo" }, screens = { category: { name: "Écrans", slug: "ecrans" } }
  const shop = catalogue([product("vedette", { featured: true }), product("1"), product("2", photo), product("3"), product("4", photo), product("5", screens), product("6", { ...screens, ...photo })])
  const sorted = { ...shop, entries: photosFirst(shop.entries) }
  assert.deepEqual(sorted.entries.map(entry => entry.detail.id), ["vedette", "2", "4", "1", "3", "6", "5"])
  const ids = (params: Record<string, string>, scope = {}) => searchCatalogue(sorted, readFilters(params), scope).products.map(item => item.id)
  assert.deepEqual(ids({}, { category: "ecrans" }), ["6", "5"])
  // Un tri demandé par le visiteur reste exact, photo ou non.
  assert.deepEqual(ids({ tri: "nom" }, { category: "ecrans" }), ["5", "6"])
})
