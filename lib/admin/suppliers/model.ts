/** Vocabulaire commun à la lecture des listes, à la comparaison et aux écrans. Aucun accès à la base ici. */

/** L’ordre donne la priorité : si les deux ont le produit, le prix du premier est utilisé. */
export const SUPPLIERS = {
  joutech: { name: "Joutech", series: { general: "Tarif général", consommables: "Consommables", apple: "Mac et Apple", cameras: "Caméras", autre: "Autre liste" } },
  disway: { name: "Disway", series: { general: "Tarif général", autre: "Autre liste" } },
} as const
export type SupplierId = keyof typeof SUPPLIERS
export const SUPPLIER_IDS = Object.keys(SUPPLIERS) as [SupplierId, ...SupplierId[]]
export const supplierName = (id: string | null | undefined) => SUPPLIERS[id as SupplierId]?.name ?? "Fournisseur inconnu"
export const seriesOf = (id: string): Record<string, string> => SUPPLIERS[id as SupplierId]?.series ?? {}
export const seriesName = (supplier: string, series: string) => seriesOf(supplier)[series] ?? "Liste"

export const ISSUES = {
  reference: "Référence absente",
  "reference-date": "Référence transformée en date par Excel",
  "reference-nombre": "Référence tronquée par Excel (format scientifique)",
  formule: "Contenu refusé : la cellule contient une formule",
  prix: "Prix illisible",
  designation: "Désignation absente",
} as const
export type Issue = keyof typeof ISSUES

/** Une ligne d’une liste de prix. `price` est null quand le prix n’est pas communiqué ou pas lisible. */
export type Offer = {
  sheet: string; row: number; reference: string; designation: string
  brand: string | null; family: string | null; section: string | null
  price: number | null; listPrice: number | null
  availability: string | null; available: boolean | null
  issue: Issue | null
}

export const ROUNDINGS = {
  none: "Au centime, sans arrondi",
  "1": "Au dirham supérieur",
  "5": "Au multiple de 5 DH supérieur",
  "10": "Au multiple de 10 DH supérieur",
} as const
export type Rounding = keyof typeof ROUNDINGS
export type PriceRule = { coefficient: number; categories: Record<string, number>; rounding: Rounding; threshold: number }

type KindInfo = { name: string; section: "ready" | "decide" | "info"; help: string }
/** Groupes de l’écran de contrôle, dans l’ordre d’affichage. */
export const KINDS = {
  hausse: { name: "Hausses", section: "ready", help: "Le prix d’achat a augmenté, le prix de vente suit la règle." },
  baisse: { name: "Baisses", section: "ready", help: "Le prix d’achat a baissé, le prix de vente suit la règle." },
  retour: { name: "De nouveau disponibles", section: "ready", help: "Ces produits avaient été rendus indisponibles par une mise à jour. Ils reviennent sur une liste." },
  verrouille: { name: "Prix verrouillés", section: "ready", help: "Votre prix de vente ne change pas. Seul le prix d’achat est mis à jour." },
  ecart: { name: "Écarts inhabituels", section: "decide", help: "Variation égale ou supérieure au seuil d’alerte. Vérifiez chaque ligne avant de la cocher." },
  manuel: { name: "Prix saisis à la main", section: "decide", help: "Le prix en boutique ne suit pas la règle. Cochez pour le remplacer, ou verrouillez-le pour le garder." },
  doublon: { name: "Doublons", section: "decide", help: "Un fournisseur donne plusieurs prix pour la même référence. Choisissez le bon : sans choix, rien ne change." },
  rapprochement: { name: "Ressemblances", section: "decide", help: "Référence ou nom proche d’un produit de la boutique. Confirmez seulement si c’est bien le même produit." },
  absent: { name: "Absents des listes", section: "decide", help: "Cochez pour les rendre indisponibles : ils restent dans la boutique, sur devis seulement. Rien n’est supprimé." },
  nouveau: { name: "Nouveaux produits", section: "decide", help: "Cochez ceux à ajouter. Ils sont créés en brouillon, invisibles dans la boutique tant que vous ne les publiez pas." },
  nc: { name: "Prix non communiqués", section: "info", help: "Le produit est sur une liste, sans prix. Le prix de la boutique ne change pas." },
  illisible: { name: "Lignes illisibles", section: "info", help: "Ces lignes n’ont pas pu être utilisées. Corrigez-les dans le fichier si elles comptent, puis ajoutez-le de nouveau." },
  inchange: { name: "Sans changement", section: "info", help: "Le prix et la disponibilité sont déjà à jour." },
} as const satisfies Record<string, KindInfo>
export type Kind = keyof typeof KINDS
export const KIND_IDS = Object.keys(KINDS) as [Kind, ...Kind[]]

/** Précisions affichées sur une ligne de l’écran de contrôle. */
export const REASONS: Record<string, string> = {
  "seul-disway": "Seulement chez Disway",
  "nc-prioritaire": "Prix non communiqué chez Joutech",
  "rupture-prioritaire": "Indisponible chez Joutech",
  "doublon-identique": "Ligne en double, même prix",
  choix: "Prix choisi par vous",
  lien: "Rapproché par vous",
  partage: "Référence partagée par plusieurs produits de la boutique",
  rupture: "Indisponible chez le fournisseur",
  "deja-indisponible": "Déjà indisponible",
  archive: "Archivé : non mis à jour",
  perte: "Prix de vente inférieur ou égal au prix d’achat",
  "a-rapprocher": "Une ressemblance attend votre réponse",
  suffixe: "Même référence, suffixe régional différent",
  contenue: "La référence du produit figure dans la désignation",
  nom: "Désignation proche",
  jumeau: "Existe aussi avec un autre suffixe régional",
  designation: "Désignation absente",
  coefficient: "Même prix d’achat, règle de prix modifiée",
}
