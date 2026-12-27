// Règles commerciales partagées par l’affichage et l’enregistrement des commandes.
// Le serveur recalcule toujours : ces fonctions ne servent côté navigateur qu’à afficher.
export const VAT_RATE = 20
export const SHIPPING_FEE = 50
export const FREE_SHIPPING_FROM = 1000 // sous-total HT, en DH
export const MAX_QUANTITY = 999
export const MAX_LINES = 60

export const PAYMENT_METHODS = {
  cash_on_delivery: { label: "Règlement à la livraison", detail: "Vous réglez à la réception du matériel." },
  bank_transfer: { label: "Virement bancaire", detail: "Ekwip vous transmet ses coordonnées bancaires avec la confirmation de la commande." },
} as const
export type PaymentMethod = keyof typeof PAYMENT_METHODS

export type CartLine = {
  id: string
  slug: string
  name: string
  sku: string
  image: string | null
  category: string | null
  quantity: number
  price: number
  total: number
  orderable: boolean
  rentable: boolean
}
export type Totals = { subtotal: number; vat: number; shipping: number; total: number }
export type PricedCart = { lines: CartLine[]; missing: string[]; totals: Totals }

const cents = (amount: number) => Math.round(amount * 100)

export const lineTotal = (price: number, quantity: number) => (cents(price) * quantity) / 100

/** Les montants sont additionnés en centimes pour éviter les écarts d’arrondi. */
export function computeTotals(lines: { price: number; quantity: number }[]): Totals {
  const subtotal = lines.reduce((sum, line) => sum + cents(line.price) * line.quantity, 0)
  const vat = Math.round((subtotal * VAT_RATE) / 100)
  const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_FROM * 100 ? 0 : SHIPPING_FEE * 100
  return { subtotal: subtotal / 100, vat: vat / 100, shipping: shipping / 100, total: (subtotal + vat + shipping) / 100 }
}

export const withVat = (price: number) => Math.round((cents(price) * (100 + VAT_RATE)) / 100) / 100

const formatter = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** « 8 014,30 DH », avec des espaces insécables. */
export const formatPrice = (amount: number) => formatter.format(amount).replace(/\u202f/g, "\u00a0") + "\u00a0DH"
