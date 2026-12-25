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
export const label = (labels: Labels, value: string) => labels[value] ?? { name: value, tone: "neutral" as const }
