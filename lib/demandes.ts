import { z } from "zod"
import { areas, special } from "../vitrine/navigation.mjs"

const subjects = new Map<string, string>([
  ["projet", "Un projet à définir"], ["achat", "Achat de matériel"],
  ["connect", "Projet audiovisuel"], ["partenariat", "Partenariat"], ["rento", "Location avec Rento"],
])
for (const [key, label] of [...areas, ...special]) subjects.set(key, label)

const line = (len: number) => z.string().trim().max(len).regex(/^[^\r\n\0]*$/)
export const address = z.string().trim().max(254).email().toLowerCase()
const identity = z.object({
  name: line(120).refine(s => s.length >= 2),
  email: address,
  company: line(160).default(""),
  phone: line(50).default(""),
  website: z.string().max(0).optional(),
  token: z.string().uuid().optional(),
})
const article = z.object({
  productId: z.union([line(128), z.number().int()]),
  productName: line(255).refine(Boolean),
  sku: line(128).nullish(),
  quantity: z.number().int().positive().max(9999),
  unitPrice: z.number().nonnegative().optional(),
  subtotal: z.number().nonnegative().optional(),
})
export const contact = identity.extend({
  topic: line(50).default("projet").refine(key => subjects.has(key)),
  message: z.string().trim().min(10).max(4000),
}).transform(d => ({ ...d, title: subjects.get(d.topic)!, items: [] as z.infer<typeof article>[] }))

export const quote = z.preprocess(input => {
  if (typeof input !== "object" || !input) return input
  const d = input as Record<string, unknown>
  return { ...d, name: d.name ?? d.customerName, email: d.email ?? d.customerEmail,
    phone: d.phone ?? d.customerPhone, company: d.company ?? d.customerCompany }
}, identity.extend({
  message: z.string().trim().max(4000).default(""),
  items: z.array(article).min(1).max(100),
}).transform(d => ({ ...d, title: "Demande de devis", topic: "devis" })))

export const checkout = identity.extend({
  items: z.array(article).min(1).max(100),
}).transform(d => ({ ...d, title: "Commande boutique", topic: "commande", message: "" }))

export type Demande = z.infer<typeof contact> | z.infer<typeof quote> | z.infer<typeof checkout>
