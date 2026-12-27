import type { Tone } from "./ui"

type Labels = Record<string, { name: string; tone: Tone }>
export const ORDER_STATUS: Labels = {
  pending: { name: "À confirmer", tone: "wait" }, processing: { name: "Confirmée", tone: "info" }, shipped: { name: "Expédiée", tone: "info" },
  delivered: { name: "Livrée", tone: "good" }, cancelled: { name: "Annulée", tone: "bad" },
}
export const PAYMENT_STATUS: Labels = {
  pending: { name: "À encaisser", tone: "wait" }, paid: { name: "Payée", tone: "good" }, failed: { name: "Échec", tone: "bad" }, refunded: { name: "Remboursée", tone: "neutral" },
}
export const REQUEST_STATUS: Labels = {
  pending: { name: "À traiter", tone: "wait" }, contacted: { name: "Contacté", tone: "info" }, quoted: { name: "Devis envoyé", tone: "info" },
  accepted: { name: "Gagnée", tone: "good" }, rejected: { name: "Sans suite", tone: "neutral" },
}
export const PRODUCT_STATUS: Labels = {
  active: { name: "En ligne", tone: "good" }, draft: { name: "Brouillon", tone: "wait" }, archived: { name: "Archivé", tone: "neutral" },
}
export const CLIENT_STATUS: Labels = {
  active: { name: "Actif", tone: "good" }, pending: { name: "En attente", tone: "wait" }, inactive: { name: "Inactif", tone: "neutral" },
}
export const SHEET_STATE: Labels = {
  new: { name: "À chercher", tone: "neutral" }, proposed: { name: "À valider", tone: "wait" }, published: { name: "Publiée", tone: "good" },
  absent: { name: "Sans fiche", tone: "neutral" }, refused: { name: "Écartée", tone: "neutral" },
}
/** Raisons d’une fiche absente (lib/admin/fiches). */
export const ABSENCE = {
  missing: { short: "Introuvable", name: "Référence inconnue d’Icecat", hint: "référence propre au distributeur ou à un pays. Corrigez-la dans la fiche si vous connaissez celle du fabricant." },
  restricted: { short: "Accès réservé", name: "Réservé aux revendeurs agréés par la marque", hint: "la marque doit autoriser votre compte Icecat." },
  paid: { short: "Abonnement", name: "Marque absente de l’offre gratuite", hint: "la marque ne figure que dans l’offre payante, Full Icecat." },
  unreleased: { short: "En préparation", name: "Fiche en préparation chez Icecat", hint: "à chercher à nouveau dans quelques semaines." },
  no_reference: { short: "Sans référence", name: "Marque ou référence du fabricant manquante", hint: "complétez la marque du produit ou indiquez la référence du fabricant dans la fiche." },
  error: { short: "Panne", name: "Icecat n’a pas répondu", hint: "le prochain lancement réessaiera." },
} as const
export const label = (labels: Labels, value: string) => labels[value] ?? { name: value, tone: "neutral" as const }
