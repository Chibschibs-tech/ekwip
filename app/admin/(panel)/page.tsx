"use client"

import Link from "next/link"
import type { ReactNode } from "react"
import { useAdminData } from "@/components/admin/api"
import { OriginReport } from "@/components/admin/origin"
import { formatDate, Loading, PageTitle } from "@/components/admin/ui"
import type { Dashboard } from "@/lib/admin/sales"
import { formatPrice } from "@/lib/commerce"

export default function DashboardPage() {
  const { data, error, reload } = useAdminData<Dashboard>("dashboard")
  if (!data) return <><PageTitle title="Tableau de bord" /><Loading error={error} retry={reload} /></>
  const { orders, sales, requests, products } = data
  const change = sales.previous > 0 ? Math.round((sales.month / sales.previous - 1) * 100) : null
  return (
    <>
      <PageTitle title="Tableau de bord" intro="Chiffres lus en base, commandes annulées exclues." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Figure title="Demandes à traiter" value={requests.pending} href="/admin/demandes" urgent={requests.pending > 0}>{requests.month} reçue{requests.month > 1 ? "s" : ""} ce mois-ci</Figure>
        <Figure title="Commandes à confirmer" value={orders.pending} href="/admin/orders" urgent={orders.pending > 0}>{orders.month} reçue{orders.month > 1 ? "s" : ""} ce mois-ci</Figure>
        <Figure title="Commandé ce mois-ci, TTC" value={formatPrice(sales.month)} href="/admin/orders">{change === null ? "Aucune commande le mois dernier" : `${change >= 0 ? "+" : ""}${change} % par rapport au mois dernier entier`} · {formatPrice(sales.paid)} encaissés</Figure>
        <Figure title="Produits en ligne" value={products.active} href="/admin/catalogue/products">{products.withoutImage > 0 ? `${products.withoutImage} sans photo` : "Tous avec photo"}</Figure>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="ventes" className="panneau"><h2 id="ventes" className="text-xl">Commandes des 30 derniers jours, TTC</h2><Chart days={data.days} /></section>
        <section aria-labelledby="meilleurs" className="panneau">
          <h2 id="meilleurs" className="text-xl">Produits les plus commandés</h2><p className="text-[13px] text-steel">90 derniers jours, montant HT</p>
          {data.best.length === 0 ? <p className="mt-4 text-steel">Les ventes apparaîtront ici.</p> : (
            <ol className="mt-3 divide-y divide-line">{data.best.map(item => <li key={item.name} className="flex justify-between gap-4 py-2.5"><span>{item.quantity} × {item.name}</span><b className="shrink-0 font-display tabular-nums">{formatPrice(item.total)}</b></li>)}</ol>
          )}
        </section>
      </div>
      <OriginReport lines={data.origins} />
    </>
  )
}

function Figure({ title, value, href, urgent = false, children }: { title: string; value: ReactNode; href: string; urgent?: boolean; children: ReactNode }) {
  return (
    <Link href={href} className={`panneau block transition-colors hover:border-blue sm:p-5 ${urgent ? "border-l-4 border-l-[#c98a12]" : ""}`}>
      <span className="text-steel">{title}</span><b className="titre my-1 block text-[26px] tabular-nums">{value}</b><span className="text-[13px] text-steel">{children}</span>
    </Link>
  )
}

function Chart({ days }: { days: Dashboard["days"] }) {
  const max = Math.max(...days.map(day => day.total))
  if (max === 0) return <p className="mt-4 text-steel">Aucune commande sur la période.</p>
  return (
    <figure className="mt-6">
      <div className="flex h-44 items-end gap-[3px]" role="img" aria-label={`Montant commandé par jour, maximum ${formatPrice(max)}`}>
        {days.map(day => (
          <div key={day.day} title={`${formatDate(day.day)} : ${formatPrice(day.total)}, ${day.orders} commande${day.orders > 1 ? "s" : ""}`} className="flex h-full flex-1 items-end rounded-t bg-mist">
            <div className="w-full rounded-t bg-blue" style={{ height: day.total ? Math.max(3, (day.total / max) * 100) + "%" : 0 }} />
          </div>
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between text-[13px] text-steel"><span>{formatDate(days[0].day)}</span><span>Maximum : {formatPrice(max)}</span><span>Aujourd’hui</span></figcaption>
    </figure>
  )
}
