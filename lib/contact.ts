import { z } from "zod"
export const contactSubjects = {
  devis: "Équipements & devis",
  rento: "Location Rento",
  connect: "Projet audiovisuel",
  tech: "Application métier ou e-commerce",
  automatisation: "Intégration, automatisation ou IA",
  partenariat: "Partenariat",
  autre: "Autre demande",
} as const
export const contactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  company: z.string().trim().max(180).default(""),
  phone: z.string().trim().max(40).default(""),
  subject: z.enum(["devis","rento","connect","tech","automatisation","partenariat","autre"]),
  message: z.string().trim().min(10).max(5000),
  website: z.string().max(200).default(""),
})
