import type { PriceRule, Rounding } from "./model"

const STEPS: Record<Rounding, number> = { none: 1, "1": 100, "5": 500, "10": 1000 } // en centimes

/** Prix de vente HT. Calcul en entiers : 19,99 × 1,15 ne dépend pas des erreurs d’arrondi des nombres à virgule. */
export function sellingPrice(cost: number, categoryId: string | null, rule: PriceRule): number {
  const coefficient = Math.round(((categoryId && rule.categories[categoryId]) || rule.coefficient) * 10_000)
  const product = Math.round(cost * 100) * coefficient // en dix-millièmes de centime
  if (rule.rounding === "none") return Math.floor((product + 5000) / 10_000) / 100
  const step = STEPS[rule.rounding]
  return (Math.ceil(product / (10_000 * step)) * step) / 100
}

export const sameAmount = (a: number | null, b: number | null) =>
  a === b || (a !== null && b !== null && Math.abs(a - b) < 0.005)

/** Variation en pour cent, à un chiffre après la virgule. null si l’ancien montant est inconnu ou nul. */
export const variation = (before: number | null, after: number | null) =>
  before === null || after === null || before <= 0 ? null : Math.round(((after - before) / before) * 1000) / 10
