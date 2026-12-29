import { formatPrice } from "../../commerce"
import { adminMessage, type Mail } from "../../mail"
import type { Line } from "./compare"

const MAX_LISTED = 20
type PriceReport = { problem: string | null; first: boolean; moved: Line[]; outOfStock: Line[]; waiting: number; missing: number }
const several = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`

/** Rapport du matin sur les prix publics de Joutech, pour le compte d’administration seulement. */
export function pricesMessage(to: string, { problem, first, moved, outOfStock, waiting, missing }: PriceReport): Mail {
  const screen = "https://ekwip.ma/admin/catalogue/prix-joutech"
  const list = (lines: Line[], describe: (line: Line) => string) => lines.slice(0, MAX_LISTED).map(describe).join("\n") +
    (lines.length > MAX_LISTED ? `\net ${lines.length - MAX_LISTED} de plus dans l’administration.` : "")
  const sorted = [...moved].sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))
  const title = problem ? "Prix Joutech : lecture impossible" : first ? `Prix Joutech : ${several(moved.length, "prix différent", "prix différents")}`
    : moved.length ? `Prix Joutech : ${several(moved.length, "changement", "changements")}` : `Prix Joutech : ${several(outOfStock.length, "produit en rupture", "produits en rupture")}`
  const paragraphs = problem ? [problem, "Aucun prix n’a été modifié. Les prix de la dernière lecture restent affichés dans l’administration."] : [
    ...(moved.length ? [`${first ? "Prix différents de la boutique" : "Prix modifiés chez Joutech"} (TTC, boutique puis Joutech) :\n` +
      list(sorted, line => `${line.name.slice(0, 60)} · ${line.reference} : ${formatPrice(line.ours)}, ${formatPrice(line.theirs!)} (${line.gap > 0 ? "+" : ""}${Math.round(line.gap)} %)`)] : []),
    ...(outOfStock.length ? ["Nouvelles ruptures chez Joutech :\n" + list(outOfStock, line => `${line.name.slice(0, 60)} · ${line.reference}`)] : []),
    `À décider : ${several(waiting, "prix", "prix")}. Introuvables chez Joutech : ${several(missing, "produit", "produits")}.`,
    "Aucun prix ne change sans votre accord :", screen]
  return adminMessage(to, title, "suivi des prix", paragraphs)
}
