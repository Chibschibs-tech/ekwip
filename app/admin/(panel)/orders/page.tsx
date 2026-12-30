"use client"

import { useMemo, useState } from "react"
import { adminFetch, messageOf, useAdminData } from "@/components/admin/api"
import { label, ORDER_STATUS, PAYMENT_STATUS } from "@/components/admin/labels"
import { useNotice } from "@/components/admin/notice"
import { OriginNote } from "@/components/admin/origin"
import { Badge, formatDate, Loading, Modal, PageTitle, SelectField, slim, TableBox } from "@/components/admin/ui"
import type { AdminOrder } from "@/lib/admin/sales"
import { formatPrice } from "@/lib/commerce"

const NEXT: Record<string, { status: string; name: string } | undefined> = {
  pending: { status: "processing", name: "Confirmer la commande" }, processing: { status: "shipped", name: "Marquer comme expédiée" }, shipped: { status: "delivered", name: "Marquer comme livrée" },
}

export default function OrdersPage() {
  const { data, error, reload, setData } = useAdminData<AdminOrder[]>("orders")
  const notice = useNotice()
  const [status, setStatus] = useState("all")
  const [query, setQuery] = useState("")
  const [openId, setOpenId] = useState<string | null>(null)
  const open = data?.find(order => order.id === openId)

  const shown = useMemo(() => {
    const text = query.trim().toLowerCase()
    return (data ?? []).filter(order => (status === "all" || order.status === status) &&
      (!text || [order.orderNumber, order.customerName, order.customerEmail, order.delivery?.company, order.delivery?.phone].some(value => value?.toLowerCase().includes(text))))
  }, [data, status, query])

  async function update(order: AdminOrder, change: { status?: string; paymentStatus?: string }) {
    try {
      const saved = await adminFetch<AdminOrder>("orders/" + order.id, { method: "PUT", body: change })
      setData(list => list.map(item => (item.id === order.id ? saved : item)))
      notice(`${order.orderNumber} mise à jour.`)
    } catch (problem) { notice(messageOf(problem), true) }
  }

  return (
    <>
      <PageTitle title="Commandes" intro="Commandes passées dans la boutique. Le client attend votre confirmation tant que l’état est « À confirmer »." />
      {!data ? <Loading error={error} retry={reload} /> : (
        <>
          <div className="mb-5 flex flex-wrap gap-2.5">
            <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Numéro, client, téléphone…" aria-label="Rechercher une commande" className="champ h-11 max-w-sm flex-1" />
            <select value={status} onChange={event => setStatus(event.target.value)} aria-label="Filtrer par état" className="champ h-11 w-auto">
              <option value="all">Tous les états ({data.length})</option>
              {Object.entries(ORDER_STATUS).map(([value, { name }]) => <option key={value} value={value}>{name} ({data.filter(order => order.status === value).length})</option>)}
            </select>
          </div>
          {shown.length === 0 ? <p className="panneau text-steel">Aucune commande dans cette vue.</p> : (
            <TableBox>
              <thead><tr><th>Commande</th><th>Client</th><th>Total TTC</th><th>État</th><th>Règlement</th><th><span className="sr-only">Ouvrir</span></th></tr></thead>
              <tbody>
                {shown.map(order => {
                  const state = label(ORDER_STATUS, order.status), payment = label(PAYMENT_STATUS, order.paymentStatus)
                  return (
                    <tr key={order.id}>
                      <td className="whitespace-nowrap"><button type="button" onClick={() => setOpenId(order.id)} className="lien py-1">{order.orderNumber}</button><span className="block text-[13px] text-steel">{formatDate(order.createdAt, true)}</span></td>
                      <td>{order.customerName}{order.delivery?.company && <span className="block text-[13px] text-steel">{order.delivery.company}</span>}</td>
                      <td className="whitespace-nowrap tabular-nums">{formatPrice(order.total)}</td>
                      <td><Badge tone={state.tone}>{state.name}</Badge></td><td><Badge tone={payment.tone}>{payment.name}</Badge></td>
                      <td className="text-right"><button type="button" tabIndex={-1} aria-hidden="true" onClick={() => setOpenId(order.id)} className={"bouton bouton-contour " + slim}>Ouvrir</button></td>
                    </tr>
                  )
                })}
              </tbody>
            </TableBox>
          )}
        </>
      )}
      {open && <OrderDetail order={open} onClose={() => setOpenId(null)} update={change => update(open, change)} />}
    </>
  )
}

function OrderDetail({ order, onClose, update }: { order: AdminOrder; onClose: () => void; update: (change: { status?: string; paymentStatus?: string }) => void }) {
  const next = NEXT[order.status]
  const place = (value: AdminOrder["delivery"]) => value && [value.address, [value.postalCode, value.city].filter(Boolean).join(" ")].filter(Boolean).join(", ")
  const phone = order.delivery?.phone
  return (
    <Modal title={order.orderNumber} onClose={onClose} wide>
      <p className="text-steel">Passée le {formatDate(order.createdAt, true)}</p>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <div>
          <h3 className="text-base">Client</h3>
          <p>{order.customerName}{order.delivery?.company && <><br />{order.delivery.company}</>}</p>
          <p><a className="lien font-sans font-normal" href={`mailto:${order.customerEmail}?subject=${encodeURIComponent("Votre commande Ekwip " + order.orderNumber)}`}>{order.customerEmail}</a></p>
          {phone && <p><a className="lien font-sans font-normal" href={"tel:" + phone.replace(/[^\d+]/g, "")}>{phone}</a></p>}
          {order.billing?.ice && <p>ICE : {order.billing.ice}</p>}
        </div>
        <div>
          <h3 className="text-base">Livraison</h3><p>{place(order.delivery) || "Non renseignée"}</p>
          {place(order.billing) && place(order.billing) !== place(order.delivery) && <><h3 className="mt-3 text-base">Facturation</h3><p>{place(order.billing)}</p></>}
          <h3 className="mt-3 text-base">Règlement prévu</h3><p>{order.paymentMethod ?? "Non précisé"}</p>
        </div>
      </div>
      <OriginNote origin={order.origin} />
      {order.notes && <p className="mt-4 whitespace-pre-wrap rounded-lg bg-mist p-3"><b className="font-display">Note du client : </b>{order.notes}</p>}
      <ul className="mt-5 divide-y divide-line border-y border-line">
        {order.items.map(item => <li key={item.id} className="flex justify-between gap-4 py-2.5"><span>{item.quantity} × {item.productName}<span className="block text-[13px] text-steel">Réf. {item.sku} · {formatPrice(item.price)} HT l’unité</span></span><span className="shrink-0 tabular-nums">{formatPrice(item.total)}</span></li>)}
      </ul>
      <p className="mt-3 text-right tabular-nums text-steel">HT {formatPrice(order.subtotal)} · TVA {formatPrice(order.tax)} · Livraison {formatPrice(order.shipping)}{order.discount > 0 && ` · Remise ${formatPrice(order.discount)}`}</p>
      <p className="titre text-right text-xl tabular-nums">Total TTC {formatPrice(order.total)}</p>
      <div className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
        <SelectField label="État de la commande" value={order.status} onChange={event => update({ status: event.target.value })}>
          {Object.entries(ORDER_STATUS).map(([value, { name }]) => <option key={value} value={value}>{name}</option>)}
        </SelectField>
        <SelectField label="Règlement" value={order.paymentStatus} onChange={event => update({ paymentStatus: event.target.value })}>
          {Object.entries(PAYMENT_STATUS).map(([value, { name }]) => <option key={value} value={value}>{name}</option>)}
        </SelectField>
      </div>
      <p className="mt-3 text-[13px] text-steel">Le client voit l’état dans son espace. Aucun e-mail automatique n’est envoyé : prévenez-le depuis votre messagerie.</p>
      {next && <button type="button" onClick={() => update({ status: next.status })} className="bouton bouton-plein mt-5 w-full sm:w-auto">{next.name}</button>}
    </Modal>
  )
}
