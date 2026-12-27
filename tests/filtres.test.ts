import assert from "node:assert/strict"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { address } from "../lib/catalogue/address"
import { activeFilters, facetsFrom, indexing, indexSpecs, isFiltered, offered, readFilters, searchCatalogue, toQuery, valueSlug } from "../lib/catalogue/search"
import { technicalSheet } from "../lib/catalogue/sheet"
import { ATTRIBUTES, HEIRS, PLANS, rank, readSpecs, specsOf, type AttributeId } from "../lib/catalogue/specs"
import type { Catalogue, ProductDetail } from "../lib/catalogue/store"
import { searchable } from "../lib/catalogue/text"

type Expected = Partial<Record<(typeof ATTRIBUTES)[number]["param"], string | undefined>>
const id = (param: string) => ATTRIBUTES.find(item => item.param === param)!.id as AttributeId
/** Désignations reprises du catalogue, sans prix. Une valeur undefined vérifie que rien n’est affirmé. */
function reads(category: string, designation: string, expected: Expected) {
  const specs = readSpecs({ name: designation.split(",")[0], description: designation + "\n\nRéférence fournisseur: 64GB-512SSD", category })
  for (const [param, value] of Object.entries(expected)) assert.equal(specs[id(param)], value, `${param} : ${designation.slice(0, 70)}`)
}
const laptop = (designation: string, expected: Expected) => reads("cat-laptops", designation, expected)
const desktop = (designation: string, expected: Expected) => reads("cat-desktops", designation, expected)

test("Portables : cache, mémoire graphique, NPU et ports ne passent pas pour la mémoire ou l’écran", () => {
  laptop(`ASUS Gaming TUF FX507VV-LP211W Intel® Core™ I7 13620H (24M Cache, up to 4.9 GHz, 10 cores: 6 P-cores and 4 E-cores), RAM  16GB LPDDR5X, Ecran 15,6 FHD (1920 x 1080) 16:9 144Hz, IPS, G-Sync, 512GB SSD M.2 PCIe® Gen4 , Carte graphique NVIDIA® GeForce RTX™ 4060 8GB DDR6, Wi-Fi 6 (802.11ax), HDMI 2.1, Windows 11 Home, couleur MECHA GRAY, Garantie 2 ans`,
    { type: "Ordinateur portable", usage: "Gaming", processeur: "Intel Core i7", ram: "16 Go", stockage: "512 Go SSD", ecran: "15,6 pouces", definition: "Full HD", dalle: "IPS", frequence: "144 Hz", "carte-graphique": "NVIDIA RTX 4060", systeme: "Windows 11 Famille", garantie: "2 ans" })
  laptop(`ASUS ExpertBook P5 P5405CSA-NZ0410 Intel® Core™ Ultra 5  226V (16GB 1.6 GHz (8MB Cache, up to 4.5 GHz, 8 cores, 8 Threads); Intel® AI Boost NPU up to 40 TOPS, RAM 16GB LPDDR5X Memory on Package, 512Go M.2 2280 NVMe™ PCIe® 4.0 SSD, Ecran 14.0" WQXGA (2560 x 1600) 16:10, 400nits, 144Hz, Intel® Arc™ 130V GPU Graphics, FreeDOS, Garantie 1 an`,
    { processeur: "Intel Core Ultra 5", ram: "16 Go", stockage: "512 Go SSD", ecran: "14 pouces", definition: "WQXGA", "carte-graphique": "Intégrée", systeme: "Sans système (FreeDOS)" })
  laptop(`HP Laptop 14-ep0002nk : Intel® Core™ i5-1335U (jusqu’à 4,60 GHz avec la technologie Intel® Turbo Boost, mémoire cache L3 12 Mo, 10 cœurs, 12 threads), 8 Go RAM DDR4-3200 MHz (2 x 4 Go), 512 Go SSD PCIe® NVMe™ M.2, (14 pouces) FHD (1920 x 1080), Caméra HP True Vision FHD 1080p, windows 11 home, garantie 1an`,
    { usage: "Grand public", processeur: "Intel Core i5", ram: "8 Go", stockage: "512 Go SSD", ecran: "14 pouces", systeme: "Windows 11 Famille", garantie: "1 an" })
  laptop(`HP OmniBook X FlipNGAI 14-fm0001nk, Intel® Core ™ Ultra 5 226V (jusqu’à 4,5 GHz, 8 Mo de mémoire cache L3), 16GB  LPDDR5x-8533 MT/s, SSD 1 To PCIe® Gen4 NVMe™ M.2, 14'' 3K Tactile (2880 x 1800), OLED, 48-120 Hz, Intel® Arc™ 130 V (8 Go) Grpahics, Windows 11 Familiale unilingue, Garantie 1an`,
    { processeur: "Intel Core Ultra 5", ram: "16 Go", stockage: "1 To SSD", definition: "3K", dalle: "OLED", frequence: "120 Hz", systeme: "Windows 11 Famille" })
  laptop(`DELL PRO 14 PC14250 Intel CORE 5-120U (10 cores, up to 5,00 GHz) 8GB DDR5 5600 MT/s / 512GB SSD M.2 2230, TLC, PCIe Gen 4 NVMe, 14", FHD+, IPS, 300 cd/m², webcam infrarouge FHD /Intel® Arc™/ Wi-Fi 6E, HDMI 2.1, WINDOWS 11PRO, Couleur Gris, Garantie 3ans`,
    { usage: "Professionnel", processeur: "Intel Core 5", ram: "8 Go", ecran: "14 pouces", definition: "WUXGA", systeme: "Windows 11 Pro", garantie: "3 ans" })
})

test("Portables : barrettes, unités absentes, fautes de frappe et mots collés", () => {
  laptop(`LENOVO LOQ 17IRX10, Intel Core™ i7-13650HX (14C, 24MB Intel Smart Cache), 2x 12GB SODIMM DDR5-4800,  512 Go SSD M.2 2242 PCIe® 4.0x4 NVMe®, 17.3" FHD (1920x1080) IPS, HDMI® 2.1, up to 8K/60Hz, Carte graphique NVIDIA® GeForce RTX™ 5050 8GB GDDR7`, { ram: "24 Go", ecran: "17,3 pouces", frequence: undefined, "carte-graphique": "NVIDIA RTX 5050" })
  laptop(`LENOVO Legion Pro 5 16IAX10, Intel Core™ Ultra 9 275HX (36 Mo de cache), 2x 32 Go CSODIMM DDR5-6400, 2x 1 To SSD M.2 2280 PCIe® 4.0x4 NVMe®,  16″ WQXGA (2560x1600) OLED, NVIDIA® GeForce RTX™ 5080 16 Go GDDR7`, { ram: "64 Go", stockage: "2 x 1 To SSD" })
  laptop(`HP Victus Gaming 16-s1006nk AMD Ryzen™ 5 8645HS (jusqu’à 5,0 GHz, 16 Mo de mémoire cache L3), 16 DDR5-5600 MT/s (2 x 8 Go), 512GB SSD PCIe®, (16,1 pouces) (1920 x 1080), 144 Hz`, { processeur: "AMD Ryzen 5", ram: "16 Go", ecran: "16,1 pouces" })
  laptop(`HP Pavilion x360 2-in-1 14-ek1001nk, Intel® Core ™  i5-1335U (12 Mo de cache), 8Go RAM  DDR4-3200 MHz, 512 SSD PCIe® NVMe™ M.2, 14 Tactile FHD  (1920 x 1080), IPS`, { stockage: "512 Go SSD", ecran: "14 pouces" })
  laptop(`LENOVO Yoga Slim 7 14ILL10, Intel® Core™ Ultra 7 256V (12MB),  16GB soudés LPDDR5x-8533, mémoire MoP, 1 TBSSD M.2 2242 PCIe® 4.0x4 NVMe®, 14" 2,8K WQXGA+ (2880x1800) OLED, 120Hz`, { ram: "16 Go", stockage: "1 To SSD", definition: "3K" })
  laptop(`DELL Latitude 3550 :  INTEL CORE UTRA 7-155U (12 MB cache), 8GB DDR5 5600 MT/s, 512GB SSD M.2 2230, 15,6" FHD NON TOUCH, UBUNTO 22.04 LTS, grantie 24 Mois`, { processeur: "Intel Core Ultra 7", systeme: "Ubuntu", garantie: "2 ans" })
  laptop(`Dell Latitude 3450 : i7-1355U (12 MB cache, 10 cores, up to 5.00 GHz), 16GB, 512GB SSD, 14" FHD, Intel Iris Xe, Freedos`, { ram: "16 Go", stockage: "512 Go SSD" })
  laptop(`Dell Latitude 5530 12th  Intel Core  I5-1235U (12M cache), 15.6" FHD (1920x1080), 8GB, 1x8GB,DDR4, 3 200 MHz, M.2 512GB SSD PCIe NVMe Class 35, Windows 10 Pro`, { ram: "8 Go", stockage: "512 Go SSD", systeme: "Windows 10 Pro" })
  laptop(`Portable d’essai AMD Ryzen AI 7 350, 16 Go DDR5 (jusqu’à 64 Go), up to 64GB DDR5, 1 To SSD NVMe + 2 To HDD 5400 rpm, W11P`, { processeur: "AMD Ryzen AI 7", ram: "16 Go", stockage: "1 To SSD · 2 To HDD", systeme: "Windows 11 Pro" })
})

test("Une désignation qui se contredit ne donne aucune valeur", () => {
  laptop(`HP EliteBook 660 G11  Intel® Core™ Ultra 5 125U, 16 Go DDR5-5600 MT/s (1 x 8 Go), 512 Go SSD`, { ram: undefined, stockage: "512 Go SSD" })
  laptop(`LENOVO ThinkBook 14 G8 IAL, Intel® Core™ Ultra 5 225U, 16GB SO-DIMM DDR5-5600, 512 GB SSD, 16" WUXGA (1920x1200) IPS`, { ecran: undefined, ram: "16 Go" })
  laptop(`HP Victus Gaming 16-s0000nk, AMD Ryzen™ 7 7840HS, 16GB RAM DDR5, NVIDIA® GeForce RTX™ 4050 Ti GPU 6 Go GDDR6`, { "carte-graphique": undefined })
  laptop(`ASUS VIVOBOOK X1605VA- Intel® Core™ Ultra 5-120U (12MB Cache), RAM  8GB LPDDR5`, { processeur: undefined, ram: "8 Go" })
  laptop(`HUAWEI MATEBOOK D14,  Intel® Core™ i7-10510U (8Mo Cache), 16Go LPDDR3-2133, 512 Go, GEFORCE® MX250  2 Go`, { ram: "16 Go", stockage: undefined, "carte-graphique": "NVIDIA MX250" })
})

test("Bureau : l’écran livré avec une tour n’est pas le sien ; celui d’un tout-en-un, si", () => {
  desktop(`HP Pro Tower 400 G9 MT 13th, Processeur Intel i7-13700 (Jusqu à 5 2 Ghz 30Mo 16Coeurs ), RAM \n8 GB DDR4-3200 MHz RAM (1 x 8 GB), Disque dur 1To 7200 rpm SATA HDD, Intel® UHD Graphics 770, FreeDOS Ecran HP P22v G5 21.5'', Clavier filaire HP 125, Garantie 3 ANS`,
    { type: "Ordinateur de bureau", format: "Tour", processeur: "Intel Core i7", ram: "8 Go", stockage: "1 To HDD", ecran: undefined, systeme: "Sans système (FreeDOS)", garantie: "3 ans" })
  desktop(`Lenovo ThinkCentre neo 50a 24 Gen 5 AIO  Intel® Core™ i7-13620H (24 Mo), Intel® UHD Graphics,  8Go DDR5-5200 (Jusqu’à 32 Go de mémoire DDR5-5200),  512 Go ssd  M.2 2280, 23,8" FHD (1920x1080) IPS`, { format: "Tout-en-un", ram: "8 Go", ecran: "23,8 pouces", definition: "Full HD" })
  desktop(`Dell All-in-One Pro 24  23.8" FHD, FHD camera;  Intel Core i5-14500T; 8GB (1x8GB) DDR5 4800 MT/s; M.2 2230 512GB SSD; DisplayPort++ 1.4a (5120x3200 à 60 Hz); Ubuntu  22.04 LTS; 3Y ProSupport and Next Business Day Onsite`, { ecran: "23,8 pouces", definition: "Full HD", frequence: undefined, garantie: "3 ans" })
  desktop(`Dell Tower Plus EBT2250, Intel Core Ultra 7 265  processor (20-Core, 66MB Total Cache), 16GB, DDR5 5200MHz,  1TB SSD M.2 PCIe NVMe, NVIDIA(R) GeForce RTX(TM) 4060 8GB GDDR6, Dell Pro Wireless Keyboard and ;Mouse, Windows 11 Pro`, { usage: "Grand public", processeur: "Intel Core Ultra 7", ram: "16 Go", stockage: "1 To SSD" })
  desktop(`Lenovo Thinkcentre Neo 50q Gen 5 Tiny Intel® Core™  7 240H, 8GB SO-DIMM  DDR5-5600`, { format: "Mini PC", processeur: "Intel Core 7" })
  desktop(`DELL 22'' Monitor – SE2225HM 21.5",  Full HD (1080p) 1920 x 1080 100 Hz, VA LED, VGA, Garantie 3ans`, { type: "Écran", ecran: "21,5 pouces", definition: "Full HD", dalle: "VA", frequence: "100 Hz", processeur: undefined })
  desktop(`HP E27 G5 Monitor  68,6 cm (27 pouces), IPS, Full HD (1 920 x 1 080 à 75 Hz), DisplayPort™ 1.2, garantie 1an`, { ecran: "27 pouces", definition: "Full HD", frequence: "75 Hz" })
  desktop(`DELL 24 MONITOR - E2425H 60.47 CM (23.8) , Full HD (1080p) 1920 x 1080, 75Hz`, { ecran: "23,8 pouces" })
})

test("Impression : code HP, consommables et faux amis", () => {
  const printer = (designation: string, expected: Expected) => reads("cat-printers", designation, expected)
  printer("CANON COPIEUR IMAGERUNNER 2425i Multifonction LASER A3, Impression, copie, 25 ppm (A4) -Écran Tactile couleur WSVGA 7\", Ethernet 1000Base-T, sans fil LAN (IEEE 802.11 b/g/n), 3 ports USB 2.0, avec Toner noir", { type: "Imprimante", technologie: "Laser", impression: "Noir et blanc", papier: "A3", connexion: "Wi-Fi · Ethernet · USB" })
  printer("HP IMPRIMANTE  LJ PRO M4103FDN 40PPM, Impression, copie, scan, fax, EPRINT, NETWORK, WIRELESS -LAN Gigabit Ethernet, recto verso, USB", { fonctions: "Multifonction avec fax", impression: "Noir et blanc", connexion: "Ethernet · USB" })
  printer("HP LASERJET Pro MFP 178nw 18/4PPM, Impression, copie, scan, Wi-Fi® Direct, USB 2.0 haut débit, Ethernet 10 / 100Base-Tx", { impression: "Couleur", fonctions: "Multifonction", connexion: "Wi-Fi · Ethernet · USB" })
  printer("HP LASER PRO M455DN COULEUR 27/27 ppm, e-Print, Wi-Fi® Direct, 2x hôtes USB 2.0 haut débit; Gigabit Ethernet", { fonctions: "Impression seule", connexion: "Ethernet · USB" })
  printer("HP multifonction Jet d’encre HP DeskJet Plus Ink Advantage 6075 Impression, copie, Impression jet d'encre thermique HP, 20 ppm/17 ppm, Wi-Fi", { technologie: "Jet d’encre", impression: "Couleur" })
  printer("EPSON ECOTANK L3250 A4 à réservoir d’encre multifonction Couleur avec Wi-Fi Direct, 10ppm/5 ppm, USB, Wi-Fi", { technologie: "Réservoir d’encre", papier: "A4", connexion: "Wi-Fi · USB" })
  printer("EPSON 103 ECOTANK YELLOW INK BOTTLE", { type: "Bouteille d’encre", couleur: "Jaune", technologie: undefined })
  printer("CANON INK GI-490 C EMB Cartouche Cyan", { type: "Bouteille d’encre", couleur: "Cyan" })
  printer("CANON INK GI-41 PGBK", { type: "Bouteille d’encre", couleur: "Noir" })
  printer("CANON PAPIER LASER A4, 500 FEUILLES 80G MULTI OFFICE", { type: "Papier", papier: "A4", technologie: undefined })
  printer("EPSON IMPRIMANTE LQ2190II 24AIG 576CPS", { technologie: "Matricielle", fonctions: "Impression seule" })
  printer("EPSON EB-982W 4200 Lumens, WXGA, 1280 x 800", { type: "Vidéoprojecteur", definition: "WXGA" })
})

test("Réseau, onduleurs, stockage, logiciels, serveurs, accessoires et multimédia", () => {
  reads("cat-networking", "Aruba IOn 1830 48G Switch 24p Class4 PoE 4SFP 370W", { type: "Switch", ports: "48 ports", poe: "Oui" })
  reads("cat-networking", "HUAWEI S310S-24T4J (24*10/100/1000BASE-T ports, 4*2.5GE SFP ports, built-in AC power, Fanless)", { type: "Switch", ports: "24 ports", poe: "Non" })
  reads("cat-networking", "TP-LINK Switch 28 ports Gigabit Omada facile à gérer avec 24 ports PoE+", { ports: "28 ports", poe: "Oui" })
  reads("cat-networking", "Aruba Instant On 1430 24G SWITCH", { ports: "24 ports", poe: undefined })
  reads("cat-networking", "HUAWEI AP361_Wi-Fi 6, Indoor. 1775 Mbit/s,  Dual Radio. Ethernet (PoE)", { type: "Point d’accès Wi-Fi", wifi: "Wi-Fi 6" })
  reads("cat-ups", "EATON ONDULEUR 5E 700 IEC G2/ 360 W / 700 VA - 4 prises C13", { type: "Onduleur", puissance: "700 VA" })
  reads("cat-ups", "EATON ONDULEUR 9E3000I", { puissance: "3000 VA" })
  reads("cat-ups", "EATON PROTECTION STRIP 4 PRISES", { type: "Multiprise", puissance: undefined })
  reads("cat-storage", "LEXAR Disque dur externe SSD 1 To USB 3.1, Jusqu’à 550 Mo/s en lecture", { type: "SSD externe", capacite: "1 To" })
  reads("cat-storage", "SILICON POWER DDR5 16GB -5600MHZ CL6 UDIMM", { type: "Mémoire RAM", capacite: "16 Go" })
  reads("cat-software", "KASPERSKY SMALL OFFICE SECURITY 9.0-1 SERV+10 POST", { type: "Antivirus", postes: "10 postes", garantie: undefined })
  reads("cat-servers", `DELL PowerEdge R760XS  Dual Rank 2.5" Chassis,   Processeur Intel Xeon Silver 4410Y (cache 30 Mo) Memoire 1x32 Go DDR5 à 5600 MHz  RDIMM, 2 x 960GB SSD, 3 Ans de Garantie Pro support.`, { format: "Rack", ram: "32 Go", stockage: "2 x 960 Go SSD", garantie: "3 ans" })
  reads("cat-accessories", "LOGITECH   Corded Headset H390 - ROSE - USB", { type: "Casque", connexion: "Filaire · USB", couleur: "Rose" })
  reads("cat-accessories", "DELL EcoLoop ESSENTIAL BRIEFCASE 14-16", { type: "Sac et sacoche", ecran: "14 pouces · 15,6 pouces · 16 pouces" })
  reads("cat-laptops", "DELL EcoLoop ESSENTIAL BRIEFCASE 14-16", { type: "Sac et sacoche", ecran: undefined })
  reads("cat-accessories", "LOGITECH MK235 WIRELESS KEYBOARD AND MOUSE - GREYFRA - 2.4GHZ", { type: "Clavier et souris", connexion: "Sans fil", couleur: "Gris" })
  reads("cat-multimedia", `SAMSUNG Smartphone A56 6,7" FHD+ Dual-SIM 5G 8Go+256Go, Android, Awesome Graphite`, { type: "Smartphone", ram: "8 Go", capacite: "256 Go", ecran: "6,7 pouces", connexion: "5G", couleur: "Gris" })
  reads("cat-multimedia", `SAMSUNG TAB A9+ 5G 11" 4Go Octa Core 64Go Android 5G 5Mpx  8Mpx Mystic Navy`, { type: "Tablette", ram: "4 Go", capacite: "64 Go", ecran: "11 pouces" })
  assert.deepEqual(readSpecs({ name: "Prestation d’installation", category: null }), {})
})

test("Une valeur enregistrée remplace celle de la désignation, une valeur vide non", () => {
  const product = { name: "Dell Latitude 3450 : i7-1355U, 16GB, 512GB SSD, 14\" FHD", category: "cat-laptops" }
  const specs = specsOf({ ...product, stored: { "attr-ram": "32 Go", "attr-storage": " ", "attr-perso": "Oui", "attr-objet": {} } })
  assert.equal(specs["attr-ram"], "32 Go")
  assert.equal(specs["attr-storage"], "512 Go SSD")
  assert.equal(specs["attr-perso"], "Oui")
  assert.equal("attr-objet" in specs, false)
  assert.equal(specsOf({ ...product, stored: null })["attr-ram"], "16 Go")
})

test("Ordre logique des valeurs", () => {
  const sorted = (attribute: string, ...values: string[]) => [...values].sort((a, b) => rank(attribute, a)! - rank(attribute, b)!)
  assert.deepEqual(sorted("attr-ram", "16 Go", "8 Go", "128 Go", "32 Go"), ["8 Go", "16 Go", "32 Go", "128 Go"])
  assert.deepEqual(sorted("attr-storage", "2 x 1 To SSD", "1 To HDD", "2 To SSD", "1 To SSD", "512 Go SSD"), ["512 Go SSD", "1 To SSD", "1 To HDD", "2 To SSD", "2 x 1 To SSD"])
  assert.deepEqual(sorted("attr-screen", "15,6 pouces", "14 pouces", "13,3 pouces"), ["13,3 pouces", "14 pouces", "15,6 pouces"])
  assert.deepEqual(sorted("attr-processor", "Intel Core Ultra 7", "AMD Ryzen 5", "Intel Core i5", "Intel Core i3"), ["Intel Core i3", "Intel Core i5", "Intel Core Ultra 7", "AMD Ryzen 5"])
})

// ---- Filtres ----------------------------------------------------------------

const BRANDS: Record<string, string> = { hp: "HP", dell: "Dell", canon: "Canon" }
type Sample = [name: string, brand: string, category: string, price: number, stored?: Record<string, string>, extra?: Partial<ProductDetail>]
function build(samples: Sample[], rows: Parameters<typeof facetsFrom>[0] = []): Catalogue {
  const facets = facetsFrom(rows)
  const entries = samples.map(([name, brand, category, price, stored, extra]) => {
    const attributes = Object.entries(specsOf({ name, category: "cat-" + category, stored })).map(([id, value]) => ({ id, name: id, value }))
    return {
      updatedAt: new Date(0), index: searchable(name, BRANDS[brand]), facets: indexSpecs(facets, attributes),
      detail: { id: name, slug: name, name, sku: name, price, compareAt: null, image: null, orderable: true, rentable: category === "laptops", featured: false, highlights: [], specs: [], paragraphs: [], images: [], attributes,
        category: { name: category, slug: category }, brand: { name: BRANDS[brand], slug: brand }, ...extra } as ProductDetail,
    }
  })
  const categories = [...new Set(samples.map(sample => sample[2]))].map(slug => ({ id: "cat-" + slug, slug, name: slug, description: null, image: null, order: 0, count: 1 }))
  return { entries, facets, categories, brands: [], bySlug: new Map() }
}
const pc = (model: string, ram: number, disk: string, screen: string) => `HP Laptop ${model} Intel Core i5-1335U, ${ram} Go DDR5, ${disk} NVMe, ${screen}" FHD`
const shop = build([
  [pc("A", 8, "512 Go SSD", "15,6"), "hp", "laptops", 5000],
  [pc("B", 16, "512 Go SSD", "15,6"), "hp", "laptops", 6000],
  [pc("C", 16, "1 To SSD", "14"), "dell", "laptops", 7000, {}, { rentable: false }],
  [pc("D", 32, "512 Go SSD", "14"), "dell", "laptops", 9000, {}, { compareAt: 9900 }],
  ["Sacoche HP 14 \" Laptop Bag", "hp", "laptops", 200, {}, { rentable: false }],
  ["CANON TONER CRG 067 CYAN", "canon", "printers", 800],
])
const search = (params: Record<string, string | string[]>, scope: Parameters<typeof searchCatalogue>[2] = { category: "laptops" }) => searchCatalogue(shop, readFilters(params, shop.facets), scope)
const names = (result: ReturnType<typeof search>) => result.products.map(product => /Laptop ([A-D])/.exec(product.name)?.[1] ?? product.name)
const counts = (result: ReturnType<typeof search>, param: string) => Object.fromEntries(result.groups.find(group => group.param === param)?.values.map(value => [value.slug, value.count]) ?? [])

test("OU dans une caractéristique, ET entre les caractéristiques", () => {
  assert.deepEqual(names(search({ ram: "16-go" })), ["B", "C"])
  assert.deepEqual(names(search({ ram: "16-go,32-go" })), ["B", "C", "D"])
  assert.deepEqual(names(search({ ram: "16-go,32-go", stockage: "512-go-ssd" })), ["B", "D"])
  assert.deepEqual(names(search({ ram: ["16-go", "32-go"], stockage: "512-go-ssd", marque: "hp" })), ["B"])
  assert.deepEqual(names(search({ marque: "hp,dell", ecran: "14-pouces" })), ["C", "D"])
  assert.deepEqual(names(search({ ram: "16-go", q: "laptop", min: "6500" })), ["C"])
  assert.deepEqual(names(search({ ram: "16-go", location: "1" })), ["B"])
  assert.deepEqual(names(search({ ram: "16-go,32-go", promo: "1" })), ["D"])
  assert.deepEqual(names(search({ ram: "16-go,32-go", tri: "prix-decroissant" })), ["D", "C", "B"])
})

test("Le nombre à côté d’une valeur tient compte des autres filtres, pas de son propre groupe", () => {
  const result = search({ ram: "16-go" })
  assert.deepEqual(counts(result, "ram"), { "8-go": 1, "16-go": 2, "32-go": 1 })
  assert.deepEqual(counts(result, "stockage"), { "512-go-ssd": 1, "1-to-ssd": 1 })
  assert.deepEqual(counts(result, "marque"), { dell: 1, hp: 1 })
  assert.equal(result.rentable, 1)
  assert.deepEqual(counts(search({ ram: "16-go", stockage: "512-go-ssd" }), "ram"), { "8-go": 1, "16-go": 1, "32-go": 1 })
  // Chaque nombre annoncé est celui que l’on obtient en cochant la valeur.
  for (const [slug, count] of Object.entries(counts(result, "stockage"))) assert.equal(search({ ram: "16-go", stockage: slug }).total, count, slug)
})

test("Une caractéristique à une seule valeur n’est pas proposée ; une valeur choisie reste visible", () => {
  const all = search({})
  assert.deepEqual(all.groups.map(group => group.param), ["marque", "ram", "stockage", "ecran", "type"])
  assert.equal(search({ ram: "32-go" }).groups.some(group => group.param === "stockage"), false)
  const none = search({ ram: "8-go", stockage: "1-to-ssd" })
  assert.equal(none.total, 0)
  assert.deepEqual(none.groups.find(group => group.param === "ram")!.values.find(value => value.selected), { slug: "8-go", label: "8 Go", count: 0, selected: true })
})

test("Valeurs inconnues ignorées, valeur connue ailleurs gardée", () => {
  const result = search({ ram: "999-go,<script>", marque: "inconnue", couleur: "toString", __proto__: "x" })
  assert.equal(result.total, 5)
  assert.equal(isFiltered(result.filters), false)
  assert.equal(toQuery(result.filters), "")
  assert.deepEqual(search({ ram: "16-go,999-go" }).filters.specs, { ram: ["16-go"] })
  // Canon existe, mais pas dans les portables : aucun résultat, et le filtre se retire.
  const canon = search({ marque: "canon" })
  assert.equal(canon.total, 0)
  assert.deepEqual(activeFilters(canon).map(item => item.label), ["Canon"])
  assert.equal(search({ ram: Array.from({ length: 500 }, (_, i) => i + "-go") }).total, 4)
})

test("Sans catégorie : seulement le type de produit et la marque", () => {
  const result = search({ ram: "16-go", type: "toner" }, {})
  assert.deepEqual(search({}, {}).groups.map(group => group.param), ["type", "marque"])
  assert.deepEqual(result.filters.specs, { type: ["toner"] })
  assert.equal(result.total, 1)
  assert.deepEqual([...search({}, {}).perCategory], [["laptops", 5], ["printers", 1]])
  assert.equal(search({}, { brand: "hp" }).groups.some(group => group.param === "marque"), false)
})

test("Adresses : lisibles, stables et compatibles avec les anciens liens", () => {
  const { filters } = search({ stockage: "512-go-ssd", ram: ["32-go", "16-go"], marque: "hp,dell", q: "laptop", location: "1", tri: "nom", page: "2" })
  assert.equal(toQuery(filters), "?q=laptop&marque=dell,hp&ram=16-go,32-go&stockage=512-go-ssd&location=1&tri=nom")
  assert.equal(address([["tri", "selection"], ["stockage", "1-to-ssd"], ["ram", "16-go"], ["ram", "32-go"], ["min", ""], ["q", "hp 250"], ["marque", "hp"]]), "?q=hp+250&marque=hp&stockage=1-to-ssd&ram=16-go,32-go")
  assert.deepEqual(readFilters({ marque: "hp" }).brands, ["hp"])
  assert.equal(valueSlug("15,6 pouces"), "15-6-pouces")
  assert.equal(valueSlug("Réservoir d’encre"), "reservoir-d-encre")
  assert.notEqual(valueSlug("WUXGA+"), valueSlug("WUXGA"))
})

test("Filtres actifs : chacun se retire seul", () => {
  const items = activeFilters(search({ q: "laptop", ram: "16-go,32-go", marque: "hp", min: "1000", max: "8000", location: "1" }))
  assert.deepEqual(items.map(item => item.label), ["« laptop »", "HP", "16 Go", "32 Go", "de 1\u202f000 à 8\u202f000 DH", "Aussi en location Rento"])
  assert.equal(items[2].query, "?q=laptop&marque=hp&ram=32-go&min=1000&max=8000&location=1")
  assert.equal(items[4].query, "?q=laptop&marque=hp&ram=16-go,32-go&location=1")
})

test("Référencement : une liste filtrée n’est jamais indexée, les autres ont une seule adresse", () => {
  const page = "https://ekwip.ma/boutique/laptops"
  assert.deepEqual(indexing(page, search({})), { alternates: { canonical: page } })
  assert.deepEqual(indexing(page, search({ ram: "999-go", utm_source: "x", page: "87" })), { alternates: { canonical: page } })
  for (const params of [{ ram: "16-go" }, { marque: "hp" }, { q: "hp" }, { location: "1" }, { tri: "nom" }, { min: "10" }] as Record<string, string>[]) assert.deepEqual(indexing(page, search(params)), { robots: { index: false, follow: true } })
})

test("Attributs de l’administration : ajoutés, masqués ou limités à des catégories", () => {
  const row = (id: string, slug: string, more = {}) => ({ id, slug, name: slug, is_filterable: true, sort_order: 1, categories: ["cat-laptops"], ...more })
  const params = (rows: ReturnType<typeof row>[], category = "cat-laptops") => offered(facetsFrom(rows), category).map(facet => facet.param)
  assert.deepEqual(params([]), PLANS["cat-laptops"].map(item => ATTRIBUTES.find(attribute => attribute.id === item)!.param))
  assert.equal(params([row("attr-x", "norme")]).at(-1), "norme")
  assert.equal(params([row("attr-x", "norme")], "cat-ups").includes("norme"), false)
  // Un nom réservé, déjà pris ou invalide n’écrase rien.
  for (const slug of ["page", "marque", "ram", "a b"]) assert.equal(params([row("attr-x", slug)]).length, PLANS["cat-laptops"].length, slug)
  assert.equal(params([row("attr-ram", "ram", { is_filterable: false })]).includes("ram"), false)
  // Après la migration 009, les catégories choisies dans l’administration font foi.
  const registered = [row("attr-product-type", "type"), row("attr-ram", "ram", { categories: ["cat-desktops"] })]
  assert.equal(params(registered).includes("ram"), false)
  assert.equal(params(registered, "cat-desktops").includes("ram"), true)
  const custom = build([["Portable A", "hp", "laptops", 1, { "attr-x": "Oui" }], ["Portable B", "hp", "laptops", 1, { "attr-x": "Non" }]], [row("attr-x", "norme", { name: "Norme" })])
  assert.equal(searchCatalogue(custom, readFilters({ norme: "oui" }, custom.facets), { category: "laptops" }).total, 1)
})

test("Fiche technique : caractéristiques d’abord, sans répétition", () => {
  const attributes = [["attr-usage", "Usage", "Professionnel"], ["attr-processor", "Processeur", "Intel Core i5"], ["attr-ram", "Mémoire RAM", "16 Go"], ["attr-storage", "Stockage", "512 Go SSD"], ["attr-screen", "Taille d’écran", "14 pouces"], ["attr-gpu", "Carte graphique", "Intégrée"], ["attr-os", "Système", "Ubuntu"], ["attr-warranty", "Garantie", "3 ans"], ["attr-resolution", "Définition", "WUXGA"], ["attr-panel", "Type de dalle", "IPS"], ["attr-refresh", "Fréquence", "60 Hz"]].map(([id, name, value]) => ({ id, name, value }))
  const { facts, others } = technicalSheet(attributes, ["16GB DDR5 5600 MT/s (2 x 8 Go)/ 512GB SSD M.2 2230", "14\"", "FHD+", "IPS", "60Hz", "up to 4.6 GHz", "10 cores", "antireflet", "webcam FHD /Intel® Arc™/ Wi-Fi 6E", "Ubuntu 24.04 LTS", "Garantie 3ans", "HDMI 2.1 (4K / 60 Hz)"], "Core i5-1335U")
  const detail = Object.fromEntries(facts.map(fact => [fact.id, fact.detail]))
  assert.equal(facts[1].value, "Intel Core i5-1335U")
  assert.equal(detail["attr-processor"], "up to 4.6 GHz, 10 cores")
  assert.equal(detail["attr-ram"], "DDR5 5600 MT/s (2 x 8 Go)")
  assert.equal(detail["attr-storage"], "M.2 2230")
  assert.equal(detail["attr-gpu"], "Intel Arc")
  assert.equal(detail["attr-os"], "24.04 LTS")
  assert.equal(detail["attr-resolution"], "1920 × 1200")
  assert.deepEqual(others, ["antireflet", "webcam FHD", "Wi-Fi 6E", "HDMI 2.1 (4K / 60 Hz)"])
  const cores = "10C (6P + 4E) / 16T, P-core 2.4 / 4.9GHz, 24 Mo"
  assert.equal(technicalSheet(attributes, [cores]).facts[1].detail, cores)
  assert.deepEqual(technicalSheet([], ["USB 2.0", "Noir"]), { facts: [], others: ["USB 2.0", "Noir"] })
})

test("Migration 009 : mêmes identifiants, adresses et catégories que le code", async () => {
  const script = await readFile(new URL("../scripts/009-caracteristiques.sql", import.meta.url), "utf8")
  const proposed = Object.values(HEIRS).flat() // créées seulement par le script 012
  const rows = script.slice(script.indexOf("INSERT INTO attributes")).split("\n").filter(line => line.startsWith("  ('attr-"))
  assert.equal(rows.length, ATTRIBUTES.length)
  for (const [index, { id, name, param }] of ATTRIBUTES.entries()) {
    assert.ok(rows[index].startsWith(`  ('${id}', '${name}', '${param}', 'select', '["`), id)
    const categories = JSON.parse(/'(\[[^']*\])'\),?$/.exec(rows[index])![1])
    assert.deepEqual(categories, Object.keys(PLANS).filter(category => PLANS[category].includes(id) && !proposed.includes(category)).sort(), id)
  }
})

test("Classement proposé (012) : chaque nouvelle catégorie reprend les filtres prévus par le code", async () => {
  const script = await readFile(new URL("../scripts/012-categories.sql", import.meta.url), "utf8")
  const start = script.indexOf("reprise(")
  assert.ok(start > 0)
  const pairs = [...script.slice(start, script.indexOf("ajouts AS", start)).matchAll(/\('(cat-[a-z-]+)',\s*'(cat-[a-z-]+)'\)/g)].map(match => match.slice(1, 3))
  for (const [origin, ids] of Object.entries(HEIRS)) for (const id of ids) {
    assert.ok(pairs.some(([a, b]) => (a === origin && b === id) || (b === origin && a === id)), id)
  }
})
