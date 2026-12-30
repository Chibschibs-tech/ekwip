import { formatPrice } from "../../commerce"
import { adminMessage, type Mail } from "../../mail"
import type { Line } from "./compare"

const MAX_LISTED = 20
type PriceReport = { problem: string | null; first: boolean; moved: Line[]; stock: Line[]; waiting: number; stockWaiting: number; missing: number }
const several = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`

/** Rapport du matin sur les prix publics et le stock de Joutech, pour le compte d’administration seulement. */
export function pricesMessage(to: string, { problem, first, moved, stock, waiting, stockWaiting, missing }: PriceReport): Mail {
  const screen = "https://ekwip.ma/admin/catalogue/prix-joutech"
  const list = (lines: Line[], describe: (line: Line) => string) => lines.slice(0, MAX_LISTED).map(describe).join("\n") +
    (lines.length > MAX_LISTED ? `\net ${lines.length - MAX_LISTED} de plus dans l’administration.` : "")
  const sorted = [...moved].sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap))
  const named = (line: Line) => `${line.name.slice(0, 60)} · ${line.reference}`
  const out = stock.filter(line => line.stockChange === "rupture"), back = stock.filter(line => line.stockChange === "retour")
  const title = problem ? "Joutech : lecture impossible" : "Joutech : " + [
    moved.length ? several(moved.length, first ? "prix différent" : "prix modifié", first ? "prix différents" : "prix modifiés") : "",
    stock.length ? several(stock.length, "stock à revoir", "stocks à revoir") : ""].filter(Boolean).join(", ")
  const paragraphs = problem ? [problem, "Rien n’a été modifié dans la boutique. Les derniers prix et stocks connus restent affichés dans l’administration."] : [
    ...(moved.length ? [`${first ? "Prix différents de la boutique" : "Prix modifiés chez Joutech"} (TTC, boutique puis Joutech) :\n` +
      list(sorted, line => `${named(line)} : ${formatPrice(line.ours)}, ${formatPrice(line.theirs!)} (${line.gap > 0 ? "+" : ""}${Math.round(line.gap)} %)`)] : []),
    ...(out.length ? ["En rupture chez Joutech, encore en vente chez nous :\n" + list(out, named)] : []),
    ...(back.length ? ["De retour chez Joutech, indisponibles chez nous :\n" + list(back, named)] : []),
    `À décider : ${waiting} prix et ${several(stockWaiting, "disponibilité", "disponibilités")}. Introuvables chez Joutech : ${several(missing, "produit", "produits")}.`,
    "Rien ne change dans la boutique sans votre accord :", screen]
  return adminMessage(to, title, "suivi des prix et du stock", paragraphs)
}
