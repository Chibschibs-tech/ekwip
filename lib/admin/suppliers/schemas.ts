import { z } from "zod"
import { ISSUES, KIND_IDS, OFFERS_PER_REQUEST, ROUNDINGS, SUPPLIER_IDS, seriesOf, type Issue, type Rounding } from "./model"

const text = (max: number) => z.string().trim().max(max)
const optional = (max: number) => text(max).nullable()
const amount = z.number().finite().nonnegative().max(9_999_999.99).nullable()
const id = z.string().regex(/^[\w:-]{1,80}$/)
const day = z.iso.date().refine(value => value >= "2020-01-01" && Date.parse(value) <= Date.now() + 86_400_000, "Date non valide")

export const offer = z.object({
  sheet: text(100), row: z.number().int().positive().max(2_000_000), reference: text(100), designation: text(2000),
  brand: optional(100), family: optional(255), section: optional(255), price: amount, listPrice: amount,
  availability: optional(100), available: z.boolean().nullable(), issue: z.enum(Object.keys(ISSUES) as [Issue, ...Issue[]]).nullable(),
})
/** Une liste arrive en plusieurs envois : le premier la décrit, les suivants ajoutent des lignes. */
const offers = z.array(offer).max(OFFERS_PER_REQUEST)
export const MAX_OFFERS = 20_000

export const newList = z.object({
  supplier: z.enum(SUPPLIER_IDS), series: text(30), fileName: text(255).min(1), fileHash: z.string().regex(/^[0-9a-f]{64}$/), date: day,
  total: z.number().int().min(1).max(MAX_OFFERS),
  stats: z.object({ sheets: z.number().int().min(0).max(200), ignored: z.number().int().min(0).max(200) }), offers,
}).refine(list => Object.hasOwn(seriesOf(list.supplier), list.series))
export const moreOffers = z.object({ from: z.number().int().min(0).max(MAX_OFFERS), total: z.number().int().min(1).max(MAX_OFFERS), offers })

export const newRun = z.object({ lists: z.array(id).min(1).max(12) })
export const kindFilter = z.enum([...KIND_IDS, "moinscher", "garde"])
const keys = z.array(z.string().min(1).max(160)).min(1).max(500)
export const decision = z.discriminatedUnion("action", [
  z.object({ action: z.literal("select"), selected: z.boolean(), keys }),
  z.object({ action: z.literal("select-all"), selected: z.boolean(), kind: kindFilter, query: text(200) }),
  z.object({ action: z.literal("offer"), key: z.string().max(160), offer: id.nullable() }),
  z.object({ action: z.literal("category"), key: z.string().max(160), id: z.string().max(50).nullable() }),
  z.object({ action: z.literal("brand"), key: z.string().max(160), id: z.string().max(50).nullable() }),
  // Sans clés : toutes les ressemblances cochées.
  z.object({ action: z.literal("link"), keys: keys.nullable(), same: z.boolean() }),
])
export type DecisionInput = z.output<typeof decision>

export const apply = z.object({ comparedAt: z.iso.datetime(), count: z.number().int().positive() })

const coefficient = z.coerce.number().min(1).max(10).transform(value => Math.round(value * 10_000) / 10_000)
export const settings = z.object({
  coefficient, categories: z.record(z.string().max(50), coefficient),
  rounding: z.enum(Object.keys(ROUNDINGS) as [Rounding, ...Rounding[]]), threshold: z.coerce.number().int().min(1).max(100),
})
const column = z.number().int().min(0).max(59)
export const columnMap = z.object({
  signature: z.string().min(1).max(300),
  columns: z.object({ reference: column, designation: column, price: column, listPrice: column, availability: column, brand: column, family: column }).partial(),
})
export const lock = z.object({ locked: z.boolean() })
