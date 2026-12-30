import { z } from "zod"
import { MAX_LINES, MAX_QUANTITY, PAYMENT_METHODS, type PaymentMethod } from "./commerce"
import { cleanOrigin, type Origin } from "./origine"
import { areas, special } from "../vitrine/navigation.mjs"

const subjects = new Map<string, string>([
  ["projet", "Un projet à définir"], ["achat", "Achat de matériel"],
  ["connect", "Projet audiovisuel"], ["partenariat", "Partenariat"], ["rento", "Location avec Rento"],
])
for (const [key, label] of [...areas, ...special]) subjects.set(key, label)

export const line = (len: number) => z.string().trim().max(len).regex(/^[^\r\n\0]*$/)
export const address = z.string().trim().max(254).email().toLowerCase()
const identity = z.object({
  name: line(120).refine(s => s.length >= 2),
  email: address,
  company: line(160).default(""),
  phone: line(50).default(""),
  website: z.string().max(0).optional(),
  token: z.string().uuid().optional(),
  origine: z.unknown().transform(cleanOrigin).optional(),
})
const article = z.object({
  productId: z.union([line(128), z.number().int()]),
  productName: line(255).refine(Boolean),
  sku: line(128).nullish(),
  quantity: z.number().int().positive().max(9999),
})
export const contact = identity.extend({
  topic: line(50).default("projet").refine(key => subjects.has(key)),
  message: z.string().trim().min(10).max(4000),
}).transform(d => ({ ...d, title: subjects.get(d.topic)!, items: [] as Article[] }))

export const quote = z.preprocess(input => {
  if (typeof input !== "object" || !input) return input
  const d = input as Record<string, unknown>
  return { ...d, name: d.name ?? d.customerName, email: d.email ?? d.customerEmail,
    phone: d.phone ?? d.customerPhone, company: d.company ?? d.customerCompany }
}, identity.extend({
  message: z.string().trim().max(4000).default(""),
  items: z.array(article).min(1).max(100),
}).transform(d => ({ ...d, title: "Demande de devis", topic: "devis" })))

const place = z.object({
  address: line(300).refine(s => s.length >= 5),
  city: line(100).refine(s => s.length >= 2),
  postalCode: line(20).default(""),
})

export const cartItems = z.array(z.object({
  id: line(50).refine(Boolean),
  quantity: z.number().int().positive().max(MAX_QUANTITY),
})).min(1).max(MAX_LINES)

/** Commande de la boutique. Aucun prix n’est lu : `expectedTotal` sert seulement à signaler un changement de tarif. */
export const checkout = identity.extend({
  phone: line(50).refine(s => s.replace(/\D/g, "").length >= 9),
  ice: z.string().trim().transform(s => s.replace(/\s/g, "")).pipe(z.string().regex(/^(\d{15})?$/)).default(""),
  delivery: place,
  billing: place.nullish(),
  payment: z.enum(Object.keys(PAYMENT_METHODS) as [PaymentMethod, ...PaymentMethod[]]),
  notes: z.string().trim().max(2000).default(""),
  expectedTotal: z.number().nonnegative(),
  accepted: z.literal(true),
  items: cartItems,
})
export type Checkout = z.infer<typeof checkout>

export type Article = z.infer<typeof article> & { unitPrice?: number }
/** Contenu commun aux trois parcours, tel qu’il est enregistré et envoyé à l’équipe. */
export type Demande = {
  name: string; email: string; company: string; phone: string; token?: string
  title: string; topic: string; message: string
  items: Article[]
  total?: number
  origine?: Origin
}
