import { seriesName, supplierName } from "@/lib/admin/suppliers/model"

/** Taille de bouton des écrans fournisseurs : 44 px, confortable au doigt. */
export const compact = "min-h-[44px] px-3.5 py-2 text-sm"

export const plural = (count: number, one: string, many = one + "s") => `${count.toLocaleString("fr-FR").replace(/\u202f/g, "\u00a0")}\u00a0${count > 1 ? many : one}`
export const listName = (list: { supplier: string; series: string }) => supplierName(list.supplier) + (list.series === "general" ? "" : " · " + seriesName(list.supplier, list.series))
/** Date sans heure, au format AAAA-MM-JJ : jamais décalée par le fuseau horaire. */
export const formatDay = (day: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(day + "T00:00:00Z"))
export const signed = (value: number) => (value > 0 ? "+" : "") + value.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + "\u00a0%"
