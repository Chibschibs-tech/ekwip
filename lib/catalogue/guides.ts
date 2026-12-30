/**
 * Titres pour Google et conseils d’achat des familles, par adresse de catégorie. Les titres contiennent les mots
 * les plus cherchés au Maroc (Ubersuggest, décembre 2026) : « prix », « pc portable », « data show »…
 */
export type Guide = {
  title: string; one: string; tips: [string, string][]
  /** Produits qui donnent le prix annoncé : une multiprise ne fait pas « le prix d’un onduleur ». */
  main: RegExp
}

const GUIDES: Record<string, Guide> = {
  "ordinateurs-portables": { title: "PC portable : prix au Maroc, HP, Dell, Lenovo et ASUS", one: "d’un PC portable", main: /^PC portable/, tips: [
    ["Mémoire", "8 Go pour la bureautique simple, 16 Go pour plusieurs applications ouvertes, 32 Go pour la 3D, la vidéo ou les machines virtuelles."],
    ["Taille d’écran", "13 et 14 pouces pour se déplacer, 15 et 16 pouces pour travailler longtemps au même endroit."],
    ["Système", "Vérifiez le système livré : certains modèles sont vendus sans Windows."]] },
  "ordinateurs-de-bureau": { title: "PC de bureau : prix au Maroc, tour, mini PC et tout-en-un", one: "d’un PC de bureau", main: /^(?:PC|Mini PC)\b/, tips: [
    ["Format", "La tour se fait évoluer, le mini PC libère le bureau, le tout-en-un évite l’écran et les câbles."],
    ["Écran", "La tour et le mini PC se vendent sans écran : pensez à l’ajouter à votre liste."],
    ["Parc homogène", "Un seul modèle pour toute l’équipe simplifie la préparation et le remplacement."]] },
  "ecrans-moniteurs": { title: "Écran PC : prix au Maroc, moniteurs 22, 24 et 27 pouces", one: "d’un écran PC", main: /^Écran/, tips: [
    ["Taille", "24 pouces en Full HD conviennent à la bureautique. En 27 pouces, une définition supérieure rend les textes plus nets."],
    ["Connexion", "Comparez les prises de l’écran et de l’ordinateur : HDMI, DisplayPort, VGA ou USB-C."],
    ["Réglage", "Un pied réglable en hauteur améliore la posture sur une journée de travail."]] },
  imprimantes: { title: "Imprimante : prix au Maroc, laser, réservoirs et multifonction", one: "d’une imprimante", main: /^(?:Imprimante|Copieur)/, tips: [
    ["Volume", "Peu de pages : jet d’encre ou petite laser. Beaucoup de textes : laser. Beaucoup de couleur : modèle à réservoirs."],
    ["Coût réel", "Comparez le prix du toner ou de l’encre et le nombre de pages, pas seulement celui de l’imprimante."],
    ["Partage", "Pour plusieurs postes, choisissez une connexion réseau ou Wi-Fi et le recto verso automatique."]] },
  "encres-toners-papier": { title: "Toner et encre d’imprimante : prix au Maroc, Canon et Epson", one: "d’un toner ou d’une cartouche", main: /^(?:Toner|Cartouche|Bouteille)/, tips: [
    ["Référence", "Cherchez avec la référence inscrite sur l’ancienne cartouche ou le modèle exact de l’imprimante."],
    ["En cas de doute", "Envoyez-nous le modèle de l’imprimante : nous vérifions la compatibilité avant la commande."]] },
  scanners: { title: "Scanner de documents : prix au Maroc", one: "d’un scanner", main: /^Scanner/, tips: [
    ["À plat ou à défilement", "Le chargeur automatique numérise des piles de feuilles. La vitre convient aux livres et aux pièces fragiles."],
    ["Volume", "Comparez la vitesse et le nombre de pages par jour conseillés par le fabricant."]] },
  "videoprojecteurs-television": { title: "Data show : prix au Maroc, vidéoprojecteurs et écrans", one: "d’un data show", main: /^Vidéoprojecteur/, tips: [
    ["Luminosité", "Plus la salle est éclairée, plus il faut de lumens."],
    ["Écran de projection", "Un écran mural ou motorisé donne une image plus nette et plus contrastée qu’un mur."],
    ["Installation", "Mesurez la distance entre le projecteur et l’écran avant de choisir."]] },
  onduleurs: { title: "Onduleur : prix au Maroc, Eaton pour PC et serveurs", one: "d’un onduleur", main: /^Onduleur/, tips: [
    ["Puissance", "Additionnez les watts des appareils à protéger et gardez une marge."],
    ["Autonomie", "Un onduleur donne le temps d’enregistrer et d’éteindre. Pour travailler longtemps sans courant, il faut une autre solution."],
    ["Prises", "Comptez les prises secourues et vérifiez leur type : prises françaises ou C13."]] },
  reseau: { title: "Switch, routeur et point d’accès Wi-Fi : prix au Maroc", one: "d’un switch, d’un routeur ou d’un point d’accès", main: /^(?:Switch|Routeur|Point)/, tips: [
    ["Nombre de ports", "Comptez les postes, les imprimantes, les caméras et les points d’accès, puis gardez quelques ports libres."],
    ["PoE", "Un switch PoE alimente les points d’accès et les caméras par le câble réseau."],
    ["Couverture", "Plusieurs points d’accès bien placés valent mieux qu’un seul routeur puissant."]] },
  tablettes: { title: "Tablette : prix au Maroc, Samsung Galaxy Tab", one: "d’une tablette", main: /^Tablette/, tips: [
    ["Usage", "8 pouces pour le terrain, 11 pouces et plus pour présenter ou saisir."],
    ["Connexion", "Une version 4G ou 5G fonctionne hors du bureau, avec une carte SIM."]] },
  smartphones: { title: "Smartphone professionnel : prix au Maroc, Samsung Galaxy", one: "d’un smartphone", main: /^Smartphone/, tips: [
    ["Stockage", "128 Go laissent de la place aux photos et aux applications métier."],
    ["Flotte", "Pour une équipe, choisissez un ou deux modèles : les réglages et les accessoires sont communs."]] },
  "claviers-souris": { title: "Clavier et souris : prix au Maroc, Logitech, HP et Dell", one: "d’un clavier ou d’une souris", main: /^(?:Clavier|Souris|Ensemble|Trackball)/, tips: [
    ["Disposition", "Vérifiez AZERTY ou QWERTY dans le nom du produit."],
    ["Confort", "Une souris verticale ou un clavier silencieux changent une journée de saisie."]] },
  "audio-visioconference": { title: "Casque, webcam et visioconférence : prix au Maroc", one: "d’un casque ou d’une webcam", main: /^(?:Casque|Webcam|Système|Haut-parleur)/, tips: [
    ["Casque", "Les versions MS sont prévues pour Microsoft Teams, les versions UC pour les autres logiciels."],
    ["Salle de réunion", "Un haut-parleur mains libres capte plusieurs personnes ; un casque isole une seule voix."]] },
  "sacs-sacoches": { title: "Sac et sacoche pour PC portable : prix au Maroc", one: "d’un sac pour PC portable", main: /^(?:Sac|Sacoche)\b/, tips: [
    ["Taille", "Comparez la diagonale de l’ordinateur et celle annoncée pour le sac."]] },
  "stations-accueil-adaptateurs": { title: "Station d’accueil et adaptateur USB-C : prix au Maroc", one: "d’une station d’accueil ou d’un adaptateur", main: /^(?:Station|Hub|Adaptateur)/, tips: [
    ["Compatibilité", "La prise USB-C de l’ordinateur doit gérer l’affichage et la charge : vérifiez sa fiche technique."]] },
  stockage: { title: "Disque dur externe, SSD et clé USB : prix au Maroc", one: "d’un support de stockage", main: /^(?:Disque dur|SSD|Clé)/, tips: [
    ["Disque dur ou SSD", "Le disque dur coûte moins cher par gigaoctet. Le SSD est plus rapide et résiste mieux aux chocs."],
    ["Sauvegarde", "Gardez au moins une copie ailleurs que sur le même support."]] },
  "composants-memoire": { title: "Barrette mémoire et carte graphique : prix au Maroc", one: "d’une barrette mémoire ou d’une carte graphique", main: /^(?:Mémoire|Carte graphique)/, tips: [
    ["Compatibilité", "DDR4 et DDR5 ne sont pas interchangeables. Vérifiez la carte mère avant de commander."]] },
  serveurs: { title: "Serveur Dell PowerEdge : prix au Maroc, tour et rack", one: "d’un serveur", main: /^Serveur/, tips: [
    ["Tour ou rack", "La tour se pose dans un bureau. Le rack demande une baie et une salle ventilée."],
    ["Étude", "Processeur, mémoire et disques se choisissent selon vos logiciels : demandez un devis plutôt qu’une commande directe."]] },
  logiciels: { title: "Antivirus Kaspersky et licences Windows : prix au Maroc", one: "d’une licence", main: /^(?:Antivirus|Kaspersky|Windows|Microsoft)/, tips: [
    ["Postes et serveurs", "Comptez tous les appareils à protéger. Kaspersky Small Office Security existe avec ou sans licence serveur."],
    ["Durée", "La durée de la licence figure dans le nom du produit."]] },
}
/** Prix des produits principaux d’une famille, sans les accessoires rangés avec eux. */
export const mainPrices = (guide: Guide, products: { name: string; price: number }[]) => products.filter(product => guide.main.test(product.name)).map(product => product.price)
export const guideOf = (slug: string): Guide | undefined => (Object.hasOwn(GUIDES, slug) ? GUIDES[slug] : undefined)
