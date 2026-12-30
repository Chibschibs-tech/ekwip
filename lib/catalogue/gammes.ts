import type { Catalogue, ProductDetail } from "./store"

/**
 * Pages de gamme : une recherche fréquente au Maroc, plusieurs produits au catalogue, une adresse stable.
 * Recherches par mois, Ubersuggest, Maroc, décembre 2026. Une page sans assez de produits n’existe pas.
 */
export type Range = {
  slug: string
  /** Titre de la page et nom dans les liens. */
  name: string
  /** Titre pour Google ; il contient les mots cherchés. */
  title: string
  category: string
  /** Reconnaît les produits à leur nom affiché. */
  match: RegExp
  /** « le prix d’un PC portable HP EliteBook » */
  one: string
  text: string
  tips: [string, string][]
}
export const MIN_PRODUCTS = 3

export const RANGES: Range[] = [
  { slug: "hp-elitebook", name: "HP EliteBook", title: "HP EliteBook : prix au Maroc, modèles neufs", category: "ordinateurs-portables", match: /^PC portable.*\bEliteBook\b/, one: "d’un PC portable HP EliteBook", // 3 600
    text: "La gamme professionnelle de HP, du poste de bureau à l’ultraportable.",
    tips: [["Lire le numéro", "Les séries vont de 600, l’essentiel, à 800 puis 1000, le haut de gamme. L’avant-dernier chiffre donne la taille : 3 pour 13 pouces, 4 pour 14 pouces, 6 pour 16 pouces."],
      ["Génération", "G9, G10 et G11 indiquent la génération du modèle. À prix proche, prenez la plus récente."], ["Déploiement", "Pour plusieurs postes, gardez un seul modèle : la préparation et les accessoires sont les mêmes."]] },
  { slug: "lenovo-thinkpad", name: "Lenovo ThinkPad", title: "Lenovo ThinkPad : prix au Maroc, modèles neufs", category: "ordinateurs-portables", match: /^PC portable.*\bThinkPad\b/, one: "d’un PC portable Lenovo ThinkPad", // 2 900
    text: "Les portables professionnels de Lenovo, du poste de bureau à l’ultraléger.",
    tips: [["Choisir la série", "E14 et E16 pour le bureau, T14s pour un usage mobile quotidien, X1 Carbon et X9 pour les déplacements fréquents."], ["Taille", "Le nombre suit la diagonale : 14 pouces pour un E14, 16 pouces pour un E16."],
      ["Processeur", "Les modèles Snapdragon ont une architecture différente d’Intel : vérifiez la compatibilité de vos logiciels métier avant de commander."]] },
  { slug: "dell-latitude", name: "Dell Latitude", title: "Dell Latitude : prix au Maroc, modèles neufs", category: "ordinateurs-portables", match: /^PC portable.*\bLatitude\b/, one: "d’un PC portable Dell Latitude", // 1 300
    text: "La gamme de portables d’entreprise de Dell, du poste de bureau au 2-en-1.",
    tips: [["Lire le numéro", "Le premier chiffre donne la série : 3000 pour l’essentiel, 5000 pour un usage courant, 7000 et 9000 pour le haut de gamme. Le deuxième donne la taille : 4 pour 14 pouces, 5 pour 15,6 pouces."],
      ["Système", "Certains modèles sont livrés avec Ubuntu, d’autres avec Windows 11 Pro. Le nom du produit l’indique quand les deux existent."], ["Mémoire", "16 Go conviennent à un usage de bureau avec plusieurs applications ouvertes."]] },
  { slug: "hp-probook", name: "HP ProBook", title: "HP ProBook : prix au Maroc, modèles neufs", category: "ordinateurs-portables", match: /^PC portable.*\bProBook\b/, one: "d’un PC portable HP ProBook", // 880
    text: "Des portables professionnels pour équiper une équipe avec un budget maîtrisé.",
    tips: [["Taille", "ProBook 440 : 14 pouces, plus facile à transporter. ProBook 460 : 16 pouces, plus confortable au bureau."], ["ProBook ou EliteBook ?", "Le ProBook couvre la bureautique. L’EliteBook ajoute des finitions et des options pour les utilisateurs exigeants."]] },
  { slug: "pc-portable-gamer", name: "PC portable gamer", title: "PC portable gamer : prix au Maroc", category: "ordinateurs-portables", match: /^PC portable gamer\b/, one: "d’un PC portable gamer", // 880, « maroc » 480
    text: "Des portables avec carte graphique dédiée, pour le jeu, la 3D et le montage vidéo.",
    tips: [["Carte graphique", "C’est elle qui compte le plus pour le jeu et la 3D. Elle figure dans la fiche technique de chaque produit."], ["Mémoire", "16 Go sont un bon point de départ ; 32 Go aident pour le montage et la 3D."], ["Écran", "Une fréquence de 120 Hz ou plus rend les mouvements plus fluides."]] },
  { slug: "tablette-samsung", name: "Tablettes Samsung Galaxy Tab", title: "Tablette Samsung : prix au Maroc, Galaxy Tab", category: "tablettes", match: /^Tablette Samsung\b/, one: "d’une tablette Samsung", // 2 900, « prix maroc » 1 900
    text: "Des tablettes Android pour les équipes de terrain, l’accueil ou la prise de commande.",
    tips: [["Taille", "Galaxy Tab A9 : 8,7 pouces, tient dans une main. A9+ : 11 pouces. S8+ : 12,4 pouces."], ["Connexion", "Les versions 4G et 5G acceptent une carte SIM : utile hors du bureau, sans Wi-Fi."], ["Mémoire", "4 Go suffisent pour une application métier ou la navigation ; 8 Go pour passer d’une application à l’autre."]] },
  { slug: "imprimante-hp", name: "Imprimantes HP", title: "Imprimante HP : prix au Maroc, laser et réservoirs", category: "imprimantes", match: /^(?:Imprimante|Copieur|Traceur).*\bHP\b/, one: "d’une imprimante HP", // 880
    text: "LaserJet, Smart Tank, OfficeJet : des modèles pour le bureau individuel comme pour l’équipe.",
    tips: [["Laser ou réservoirs", "Le laser convient aux textes et aux volumes réguliers. Les réservoirs d’encre (Smart Tank) réduisent le coût de la page couleur."], ["Lettres du modèle", "Chez HP, « d » signale en général le recto verso, « n » le réseau, « w » le Wi-Fi et « f » le fax."], ["Consommables", "Notez la référence du toner ou de l’encre avant de choisir : son prix pèse autant que celui de l’imprimante."]] },
  { slug: "imprimante-canon", name: "Imprimantes et copieurs Canon", title: "Imprimante Canon : prix au Maroc, laser et copieurs", category: "imprimantes", match: /^(?:Imprimante|Copieur).*\bCanon\b/, one: "d’une imprimante Canon", // 880
    text: "Du modèle de bureau i-SENSYS au copieur A3 imageRUNNER.",
    tips: [["Imprimante ou copieur", "Un copieur A3 imageRUNNER se partage entre plusieurs services. Une i-SENSYS suffit à un petit bureau."], ["Format", "Vérifiez le besoin réel en A3 : il change la taille de la machine et le budget."]] },
  { slug: "imprimante-epson", name: "Imprimantes Epson", title: "Imprimante Epson : prix au Maroc, EcoTank et tickets", category: "imprimantes", match: /^Imprimante.*\bEpson\b/, one: "d’une imprimante Epson", // 390
    text: "EcoTank à réservoirs rechargeables, imprimantes à tickets et matricielles.",
    tips: [["EcoTank", "L’encre se verse depuis des bouteilles : un bon choix pour imprimer souvent en couleur."], ["Tickets", "Les modèles TM impriment des tickets de caisse. Vérifiez la connexion attendue par votre logiciel : USB, série ou réseau."]] },
  { slug: "onduleur-eaton", name: "Onduleurs Eaton", title: "Onduleur Eaton : prix au Maroc, 5E, Ellipse et 9E", category: "onduleurs", match: /^Onduleur Eaton\b/, one: "d’un onduleur Eaton", // 390, « onduleur prix maroc » 720
    text: "Pour protéger un poste, une caisse ou un serveur contre les coupures et les surtensions.",
    tips: [["Puissance", "Additionnez la puissance en watts des appareils à protéger et gardez une marge. Les VA affichés sont toujours plus élevés que les watts."], ["Série", "5E et Ellipse pour les postes et les petits équipements. Le 9E fonctionne en double conversion, pour les serveurs."], ["Prises", "Comptez les prises secourues et vérifiez leur type : prises françaises ou C13."]] },
  { slug: "videoprojecteur-epson", name: "Data show Epson", title: "Data show Epson : prix des vidéoprojecteurs au Maroc", category: "videoprojecteurs-television", match: /^Vidéoprojecteur Epson\b/, one: "d’un data show Epson", // « projecteur epson » 260, « data show epson » 210, « prix data show maroc » 720
    text: "Des vidéoprojecteurs pour la salle de réunion, la formation et la salle de classe.",
    tips: [["Luminosité", "Plus la salle est éclairée, plus il faut de lumens. Leur nombre figure dans le nom de chaque modèle."], ["Définition", "WXGA suffit pour des présentations. Full HD et WUXGA rendent mieux les tableaux et les petits textes."], ["Installation", "Mesurez la distance entre le projecteur et l’écran avant de choisir."]] },
  { slug: "casque-jabra", name: "Casques Jabra", title: "Casque Jabra : prix au Maroc, gamme Evolve", category: "audio-visioconference", match: /^Casque.*\bJabra\b/, one: "d’un casque Jabra", // 590, « prix maroc » 210
    text: "Des casques pour les appels, les réunions en ligne et les centres de contact.",
    tips: [["UC ou MS", "Les versions MS sont prévues pour Microsoft Teams. Les versions UC conviennent aux autres logiciels d’appel."], ["Avec ou sans fil", "Le fil évite la recharge ; le sans-fil permet de se lever pendant un appel."]] },
  { slug: "disque-dur-externe", name: "Disques durs externes et SSD portables", title: "Disque dur externe : prix au Maroc, 1 To à 4 To", category: "stockage", match: /^(?:Disque dur|SSD) externe\b/, one: "d’un disque dur externe", // 1 600, « prix maroc » 590
    text: "Pour sauvegarder un poste ou transporter des fichiers volumineux.",
    tips: [["Disque dur ou SSD", "Le disque dur coûte moins cher par gigaoctet. Le SSD est plus rapide et résiste mieux aux chocs."], ["Sauvegarde", "Gardez au moins une copie ailleurs que sur le disque externe : un seul support ne suffit pas."]] },
]

const bySlug = new Map(RANGES.map(range => [range.slug, range]))
export const findRange = (slug: string) => bySlug.get(slug)
export const rangeOf = (product: Pick<ProductDetail, "name">) => RANGES.find(range => range.match.test(product.name))
export const rangeAddress = (range: Pick<Range, "slug">) => "/boutique/gamme/" + range.slug

/** Le catalogue réduit aux produits d’une gamme : recherche, filtres et pages fonctionnent comme ailleurs. */
export const inRange = (catalogue: Catalogue, range: Range): Catalogue => ({ ...catalogue, entries: catalogue.entries.filter(entry => range.match.test(entry.detail.name)) })
/** Gammes qui ont assez de produits en ligne, avec leur nombre. */
export const openRanges = (catalogue: Pick<Catalogue, "entries">) => RANGES
  .map(range => ({ range, count: catalogue.entries.filter(entry => range.match.test(entry.detail.name)).length }))
  .filter(({ count }) => count >= MIN_PRODUCTS)
