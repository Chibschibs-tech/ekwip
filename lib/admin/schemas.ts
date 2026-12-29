import { z } from "zod"
import { linkedProduct } from "../catalogue/storefront"

const text = (max: number) => z.string().trim().max(max)
const required = (max: number) => text(max).min(1)
/** Une valeur vide devient NULL. */
const optional = (max: number) => text(max).nullish().transform(value => value || null)
const amount = z.coerce.number().finite().nonnegative().max(99_999_999)
const optionalAmount = z.union([z.literal(""), amount]).nullish().transform(value => (typeof value === "number" && value > 0 ? value : null))
const count = z.coerce.number().int().min(0).max(1_000_000)
const order = z.coerce.number().int().min(-10_000).max(10_000).default(0)

const IMAGE_DATA = /^data:image\/(png|jpeg|webp|avif|gif);base64,[A-Za-z0-9+/]+=*$/
/** Adresse https, fichier du site ou image intégrée. Jamais de SVG intégré ni de « javascript: ». */
const image = z.string().trim().max(1_500_000).refine(value =>
  value.length <= 2000 && /^(https:\/\/|\/(?!\/))[^\s"'<>]+$/.test(value) || IMAGE_DATA.test(value), "Image non valide")
const optionalImage = z.union([z.literal(""), image]).nullish().transform(value => value || null)
const link = z.union([z.literal(""), z.string().trim().max(500).regex(/^(https:\/\/|\/(?!\/)|#)[^\s"'<>]*$/)]).nullish().transform(value => value || null)

export const slugify = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 120)
const slug = z.string().trim().max(255).nullish().transform(value => slugify(value ?? ""))
const withSlug = <T extends { name: string; slug: string }>(value: T) => ({ ...value, slug: value.slug || slugify(value.name) })

export const productStatus = z.enum(["active", "draft", "archived"])
export const productType = z.enum(["sale", "rent"])
const attributes = z.record(z.string().max(100), z.string().trim().max(500)).default({})
const rentalDurations = z.array(z.object({
  duration: z.coerce.number().int().min(1).max(120), monthlyFee: amount, upfrontContribution: amount.default(0),
})).max(12).nullish()

export const product = z.object({
  name: required(255), slug, sku: required(100),
  description: optional(20_000), shortDescription: optional(1000),
  categoryId: optional(50), brandId: optional(50),
  productType, status: productStatus.default("draft"),
  price: amount.refine(value => value > 0), compareAtPrice: optionalAmount, costPrice: optionalAmount,
  images: z.array(image).max(10).default([]),
  stockQuantity: count.default(0), lowStockThreshold: count.default(5),
  attributes, isFeatured: z.boolean().default(false), rentalDurations,
}).transform(withSlug)
export type ProductInput = z.output<typeof product>

export const productBulk = z.object({
  ids: z.array(z.string().min(1).max(50)).min(1).max(2000),
  status: productStatus.optional(), categoryId: z.string().min(1).max(50).optional(), isFeatured: z.boolean().optional(),
}).refine(value => value.status !== undefined || value.categoryId !== undefined || value.isFeatured !== undefined)

export const category = z.object({
  name: required(255), slug, description: optional(2000), image: optionalImage,
  familyId: z.string().max(50).nullish().transform(value => (value && value !== "none" ? value : null)),
  order, isActive: z.boolean().default(true),
}).transform(withSlug)

export const brand = z.object({
  name: required(255), slug, description: optional(2000), logo: optionalImage, website: link, isActive: z.boolean().default(true),
}).transform(withSlug)

export const attribute = z.object({
  name: required(255), slug, type: z.enum(["select", "text", "number", "color"]),
  values: z.array(required(200)).max(200).default([]),
  isRequired: z.boolean().default(false), isFilterable: z.boolean().default(true), isVariation: z.boolean().default(false),
  order, categories: z.array(z.string().max(50)).max(200).default([]),
}).transform(withSlug)

const date = z.union([z.literal(""), z.coerce.date()]).nullish().transform(value => (value ? new Date(value).toISOString() : null))
export const banner = z.object({
  title: required(255), description: optional(1000), image: z.union([z.literal(""), image]).default(""), mobileImage: optionalImage, isMobileEnabled: z.boolean().default(false),
  link, buttonText: optional(100), position: z.enum(["hero", "sidebar", "footer", "boutique"]).default("boutique"),
  order, startDate: date, endDate: date, isActive: z.boolean().default(true),
}).refine(value => value.image || linkedProduct(value.link), { path: ["image"], message: "Ajoutez une image ou choisissez un produit" })

export const client = z.object({
  companyName: required(255), contactName: optional(255), email: z.string().trim().toLowerCase().max(255).pipe(z.email()),
  phone: optional(50), address: optional(500), city: optional(100), postalCode: optional(20),
  country: text(100).default("Maroc"), taxId: optional(50), status: z.enum(["active", "inactive", "pending"]).default("active"), notes: optional(5000),
})

export const orderStatus = z.enum(["pending", "processing", "shipped", "delivered", "cancelled"])
export const paymentStatus = z.enum(["pending", "paid", "failed", "refunded"])
export const orderUpdate = z.object({ status: orderStatus.optional(), paymentStatus: paymentStatus.optional() })
  .refine(value => value.status || value.paymentStatus)

export const requestStatus = z.enum(["pending", "contacted", "quoted", "accepted", "rejected"])
export const requestUpdate = z.object({ status: requestStatus })

const cell = z.union([z.string(), z.number(), z.boolean(), z.null(), z.undefined()])
export const importRows = z.object({
  rows: z.array(z.record(z.string().max(100), cell)).min(1).max(200),
  firstRow: z.number().int().positive().default(2),
  options: z.object({ productType, status: productStatus, createBrands: z.boolean() }),
})

// ---- Fiches des fabricants (lib/admin/fiches)
export const sheetBatch = z.object({ mode: z.enum(["new", "absent", "old"]), since: z.coerce.date().optional() })
export const sheetSearch = z.object({ brand: optional(100), code: optional(100) })
export const sheetDecision = z.object({
  action: z.enum(["publish", "refuse", "withdraw"]), ids: z.array(z.string().min(1).max(50)).min(1).max(100),
  photos: z.array(z.string().max(50)).max(10).optional(), attributes: z.array(z.string().max(50)).max(50).optional(),
})

// ---- Photos en lot (lib/admin/photos)
export const photoBatch = z.object({
  ids: z.array(z.string().min(1).max(50)).min(1).max(10), replace: z.boolean(), origin: z.enum(["marque", "distributeur", "ekwip"]),
  photos: z.array(z.object({ name: z.string().max(255), data: z.string().max(600_000).regex(/^data:image\/(webp|jpeg|png);base64,/) })).min(1).max(4),
})
// Les adresses des photos ne viennent jamais du navigateur : seulement la liste des articles.
export const brandPhotoBatch = z.object({ skus: z.array(z.string().min(1).max(100)).min(1).max(5), replace: z.boolean() })
