"use client"

import Link from "next/link"
import { useDeferredValue, useMemo, useState } from "react"
import { adminFetch, messageOf, useAdminData } from "@/components/admin/api"
import { label, PRODUCT_STATUS } from "@/components/admin/labels"
import { useNotice } from "@/components/admin/notice"
import { Badge, Loading, PageTitle, slim, TableBox } from "@/components/admin/ui"
import type { AdminProduct } from "@/lib/admin/products"
import type { listCategories } from "@/lib/admin/taxonomy"
import { formatPrice } from "@/lib/commerce"

const PAGE = 50
type Category = Awaited<ReturnType<typeof listCategories>>[number]

export default function ProductsPage() {
  const { data, error, reload } = useAdminData<AdminProduct[]>("products")
  const categories = useAdminData<Category[]>("categories")
  const notice = useNotice()
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState("all")
  const [view, setView] = useState("all")
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [working, setWorking] = useState(false)
  const text = useDeferredValue(query)

  const shown = useMemo(() => {
    const terms = text.toLowerCase().split(/\s+/).filter(Boolean)
    return (data ?? []).filter(product => {
      const haystack = `${product.name} ${product.sku} ${product.brandName ?? ""}`.toLowerCase()
      if (!terms.every(term => haystack.includes(term))) return false
      if (category === "none" ? product.categoryId : category !== "all" && product.categoryId !== category) return false
      switch (view) {
        case "all": return true
        case "image": return product.status === "active" && !product.thumbnail
        case "stock": return product.status === "active" && product.stockQuantity <= product.lowStockThreshold
        case "margin": return product.costPrice !== null && product.price <= product.costPrice
        case "featured": return product.isFeatured
        default: return product.status === view
      }
    })
  }, [data, text, category, view])
  const pages = Math.max(1, Math.ceil(shown.length / PAGE))
  const current = Math.min(page, pages)
  const rows = shown.slice((current - 1) * PAGE, current * PAGE)
  const allChecked = rows.length > 0 && rows.every(product => selected.has(product.id))
  const filter = (apply: () => void) => { apply(); setPage(1); setSelected(new Set()) }

  async function bulk(change: Record<string, unknown>, message: string) {
    setWorking(true)
    try {
      const { updated } = await adminFetch<{ updated: number }>("products/bulk", { method: "POST", body: { ids: [...selected], ...change } })
      notice(`${updated} produit${updated > 1 ? "s" : ""} : ${message}.`)
      setSelected(new Set())
      reload()
    } catch (problem) { notice(messageOf(problem), true) }
    setWorking(false)
  }
  async function remove(product: AdminProduct) {
    if (!window.confirm(`Supprimer définitivement « ${product.name} » ? Pour le retirer de la vente, archivez-le plutôt.`)) return
    try { await adminFetch("products/" + product.id, { method: "DELETE" }); notice("Produit supprimé."); reload() } catch (problem) { notice(messageOf(problem), true) }
  }

  return (
    <>
      <PageTitle title="Produits" intro="Une modification est visible aussitôt dans la boutique.">
        <Link href="/admin/catalogue/products/import-export" className="bouton bouton-contour">Importer</Link>
        <Link href="/admin/catalogue/products/create" className="bouton bouton-plein">Ajouter un produit</Link>
      </PageTitle>
      {!data ? <Loading error={error} retry={reload} /> : (
        <>
          <div className="mb-4 grid gap-2.5 sm:grid-cols-[1.4fr_1fr_1fr]">
            <input type="search" value={query} onChange={event => filter(() => setQuery(event.target.value))} placeholder="Nom, référence, marque…" aria-label="Rechercher un produit" className="champ h-11" />
            <select value={category} onChange={event => filter(() => setCategory(event.target.value))} aria-label="Catégorie" className="champ h-11">
              <option value="all">Toutes les catégories</option><option value="none">Sans catégorie</option>
              {categories.data?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <select value={view} onChange={event => filter(() => setView(event.target.value))} aria-label="Vue" className="champ h-11">
              <option value="all">Tous les états</option><option value="active">En ligne</option><option value="draft">Brouillons</option><option value="archived">Archivés</option>
              <option value="image">En ligne sans photo</option><option value="stock">Stock au seuil ou en dessous</option><option value="margin">Vendus au prix d’achat ou moins</option><option value="featured">Mis en avant</option>
            </select>
          </div>
          <div className="mb-4 flex min-h-[44px] flex-wrap items-center gap-2.5" aria-live="polite">
            {selected.size === 0 ? <p className="text-steel">{shown.length} produit{shown.length > 1 ? "s" : ""}</p> : (
              <>
                <b className="font-display">{selected.size} sélectionné{selected.size > 1 ? "s" : ""}</b>
                {shown.length > rows.length && selected.size < shown.length && <button type="button" onClick={() => setSelected(new Set(shown.map(product => product.id)))} className="lien">Tout sélectionner ({shown.length})</button>}
                <select aria-label="Changer la catégorie" value="" disabled={working} onChange={event => bulk({ categoryId: event.target.value }, "catégorie modifiée")} className="champ h-10 w-auto py-1.5 text-sm"><option value="">Changer la catégorie…</option>{categories.data?.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
                <select aria-label="Changer l’état" value="" disabled={working} onChange={event => bulk({ status: event.target.value }, "état modifié")} className="champ h-10 w-auto py-1.5 text-sm"><option value="">Changer l’état…</option>{Object.entries(PRODUCT_STATUS).map(([value, { name }]) => <option key={value} value={value}>{name}</option>)}</select>
                <button type="button" disabled={working} onClick={() => bulk({ isFeatured: true }, "mis en avant")} className={"bouton bouton-contour " + slim}>Mettre en avant</button>
                <button type="button" disabled={working} onClick={() => bulk({ isFeatured: false }, "retirés de la mise en avant")} className={"bouton bouton-contour " + slim}>Ne plus mettre en avant</button>
              </>
            )}
          </div>
          {rows.length === 0 ? <p className="panneau text-steel">Aucun produit dans cette vue.</p> : (
            <TableBox>
              <thead><tr>
                <th className="w-10"><input type="checkbox" aria-label="Sélectionner la page" checked={allChecked} className="h-5 w-5 align-middle accent-[#13385c]"
                  onChange={() => { const next = new Set(selected); rows.forEach(product => (allChecked ? next.delete(product.id) : next.add(product.id))); setSelected(next) }} /></th>
                <th>Produit</th><th>Catégorie</th><th>Prix HT</th><th>Achat HT</th><th>Stock</th><th>État</th><th><span className="sr-only">Actions</span></th>
              </tr></thead>
              <tbody>{rows.map(product => {
                const state = label(PRODUCT_STATUS, product.status)
                return (
                  <tr key={product.id}>
                    <td><input type="checkbox" aria-label={"Sélectionner " + product.name} checked={selected.has(product.id)} className="h-5 w-5 align-middle accent-[#13385c]"
                      onChange={() => { const next = new Set(selected); if (!next.delete(product.id)) next.add(product.id); setSelected(next) }} /></td>
                    <td className="min-w-[230px]"><span className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {product.thumbnail ? <img src={product.thumbnail} alt="" loading="lazy" className="h-11 w-11 shrink-0 rounded-lg border border-line object-contain" /> : <span title="Sans photo" className="h-11 w-11 shrink-0 rounded-lg border border-dashed border-[#b1c3d4]" />}
                      <span><Link href={"/admin/catalogue/products/edit/" + product.id} className="line-clamp-2 font-display font-bold hover:text-blue">{product.name}</Link><span className="text-[13px] text-steel">{product.sku}{product.brandName && " · " + product.brandName}{product.productType === "rent" && " · Location"}{product.isFeatured && " · Mis en avant"}</span></span>
                    </span></td>
                    <td>{product.categoryName ?? "—"}</td><td className="whitespace-nowrap tabular-nums">{formatPrice(product.price)}</td>
                    <td className="whitespace-nowrap tabular-nums text-steel">{product.costPrice === null ? "—" : formatPrice(product.costPrice)}</td>
                    <td className={"tabular-nums " + (product.stockQuantity <= product.lowStockThreshold ? "font-bold text-[#8a5a00]" : "")}>{product.stockQuantity}</td>
                    <td><Badge tone={state.tone}>{state.name}</Badge></td>
                    <td className="whitespace-nowrap text-right">{product.status === "active" && product.productType === "sale" && <a href={"/boutique/produit/" + product.slug} target="_blank" rel="noopener" className="lien mr-3 text-sm">Voir</a>}<button type="button" onClick={() => remove(product)} aria-label={"Supprimer " + product.name} className="min-h-[40px] text-sm text-red-800 underline underline-offset-4">Supprimer</button></td>
                  </tr>
                )
              })}</tbody>
            </TableBox>
          )}
          {pages > 1 && (
            <div className="mt-5 flex items-center justify-center gap-4">
              <button type="button" disabled={current === 1} onClick={() => setPage(current - 1)} className={"bouton bouton-contour " + slim}>Précédent</button>
              <span>Page {current} sur {pages}</span>
              <button type="button" disabled={current === pages} onClick={() => setPage(current + 1)} className={"bouton bouton-contour " + slim}>Suivant</button>
            </div>
          )}
        </>
      )}
    </>
  )
}
