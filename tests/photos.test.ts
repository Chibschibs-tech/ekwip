import assert from "node:assert/strict"
import { test } from "node:test"
import { indexCodes, matchPhoto } from "../lib/admin/photos/match"

const product = (id: string, brand: string | null, ...codes: string[]) => ({ id, brand, codes })
const index = indexCodes([
  product("portable", "HP", "X1Y22EA", "EK-1"), product("clavier", "HP", "9ZZ91A#ABF", "EK-2"), product("ecran-a", "Samsung", "LS24X360EAMXZN", "EK-3"),
  product("tablette", "Samsung", "SM-X999BZSBMWD", "EK-4"), product("tel-noir", "Samsung", "SM-S900BZKDMWD", "EK-5"), product("tel-bleu", "Samsung", "SM-S900BLBDMWD", "EK-6"),
  product("cable", "UGREEN", "15000", "EK-7"), product("souris", null, "M8", "EK-8"), product("dock", "Lenovo", "Y99-25", "66XX-GAC6-WW", "EK-9"),
  product("jumeau-1", "Dell", "210-XXYY", "EK-10"), product("jumeau-2", "Dell", "210-XXYY", "EK-11"),
])
const found = (path: string) => { const match = matchPhoto(path, index); return match && [match.ids.join("+"), match.sure] }

test("Photos : la référence du fichier désigne l’article", () => {
  assert.deepEqual(found("X1Y22EA.jpg"), ["portable", true])
  assert.deepEqual(found("hp_probook x1y22ea-2 (1).png"), ["portable", true])
  assert.deepEqual(found("9ZZ91A_ABF_front.webp"), ["clavier", true])
  assert.deepEqual(found("ae-sm-x999bzsbmwd-face-1.jpg"), ["tablette", true])
  assert.deepEqual(found("66XX-GAC6-WW-dos.png"), ["dock", true])
  assert.deepEqual(found("210-XXYY_1.jpg"), ["jumeau-1+jumeau-2", true], "une référence partagée remplit ses deux fiches")
  assert.deepEqual(found("EK-10_1.jpg"), ["jumeau-1", true], "le SKU d’Ekwip sépare les jumeaux")
})

test("Photos : à défaut, le nom du dossier", () => {
  assert.deepEqual(found("Photos HP/X1Y22EA/face 2.jpg"), ["portable", true])
  assert.deepEqual(found("X1Y22EA/9ZZ91A-ABF.jpg"), ["clavier", true], "le fichier passe avant le dossier")
  assert.equal(found("Photos HP/face.jpg"), null)
})

test("Photos : un début de référence se confirme, un doute reste à placer", () => {
  assert.deepEqual(found("9ZZ91A_1.jpg"), ["clavier", false])
  assert.deepEqual(found("LS24X360EAM-side.jpg"), ["ecran-a", false])
  assert.deepEqual(found("x999bzs.jpg"), ["tablette", false], "Samsung omet « SM- »")
  assert.equal(found("SM-S900B.jpg"), null, "deux couleurs possibles")
  assert.equal(found("IMG_2024.jpg"), null)
  assert.equal(found("photo-15000.jpg"), null, "un nombre court peut être un hasard")
  assert.deepEqual(found("15000_1.jpg"), ["cable", true])
  assert.deepEqual(found("ugreen-15000.jpg"), ["cable", true])
  assert.equal(found("clavier-M8.jpg"), null)
  assert.deepEqual(found("M8.jpg"), ["souris", true])
})
