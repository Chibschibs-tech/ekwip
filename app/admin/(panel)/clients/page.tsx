"use client"

import { useMemo, useState, type FormEvent } from "react"
import { adminFetch, messageOf, useAdminData } from "@/components/admin/api"
import { CLIENT_STATUS, label } from "@/components/admin/labels"
import { useNotice } from "@/components/admin/notice"
import { Badge, Loading, Modal, PageTitle, SelectField, slim, TableBox } from "@/components/admin/ui"
import { Field, TextField } from "@/components/shop/fields"
import type { listClients } from "@/lib/admin/sales"

type Client = Awaited<ReturnType<typeof listClients>>[number]

export default function ClientsPage() {
  const { data, error, reload } = useAdminData<Client[]>("clients")
  const notice = useNotice()
  const [query, setQuery] = useState("")
  const [editing, setEditing] = useState<Client | "new" | null>(null)
  const shown = useMemo(() => {
    const text = query.trim().toLowerCase()
    return (data ?? []).filter(client => !text || [client.companyName, client.contactName, client.email, client.phone, client.city].some(value => value.toLowerCase().includes(text)))
  }, [data, query])

  async function remove(client: Client) {
    if (!window.confirm(`Supprimer définitivement ${client.companyName} ?`)) return
    try { await adminFetch("clients/" + client.id, { method: "DELETE" }); notice("Client supprimé."); reload() } catch (problem) { notice(messageOf(problem), true) }
  }
  return (
    <>
      <PageTitle title="Clients" intro="Votre carnet d’entreprises clientes. Les acheteurs de la boutique figurent dans les commandes.">
        <button type="button" onClick={() => setEditing("new")} className="bouton bouton-plein">Ajouter un client</button>
      </PageTitle>
      {!data ? <Loading error={error} retry={reload} /> : (
        <>
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Entreprise, contact, ville…" aria-label="Rechercher un client" className="champ mb-5 h-11 max-w-sm" />
          {shown.length === 0 ? <p className="panneau text-steel">Aucun client dans cette vue.</p> : (
            <TableBox>
              <thead><tr><th>Entreprise</th><th>Contact</th><th>Ville</th><th>État</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>{shown.map(client => {
                const state = label(CLIENT_STATUS, client.status)
                return (
                  <tr key={client.id}>
                    <td><b className="font-display">{client.companyName}</b>{client.taxId && <span className="block text-[13px] text-steel">ICE {client.taxId}</span>}</td>
                    <td>{client.contactName && <span className="block">{client.contactName}</span>}<a href={"mailto:" + client.email} className="lien font-sans font-normal">{client.email}</a>{client.phone && <span className="block text-[13px] text-steel">{client.phone}</span>}</td>
                    <td>{client.city}</td><td><Badge tone={state.tone}>{state.name}</Badge></td>
                    <td className="whitespace-nowrap text-right"><button type="button" onClick={() => setEditing(client)} className={"bouton bouton-contour " + slim}>Modifier</button><button type="button" onClick={() => remove(client)} className="ml-3 min-h-[40px] text-sm text-red-800 underline underline-offset-4">Supprimer</button></td>
                  </tr>
                )
              })}</tbody>
            </TableBox>
          )}
        </>
      )}
      {editing && <ClientForm client={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
    </>
  )
}

function ClientForm({ client, onClose, onSaved }: { client: Client | null; onClose: () => void; onSaved: () => void }) {
  const notice = useNotice()
  const [saving, setSaving] = useState(false)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    try {
      await adminFetch(client ? "clients/" + client.id : "clients", { method: client ? "PUT" : "POST", body: Object.fromEntries(new FormData(event.currentTarget)) })
      notice("Client enregistré.")
      onSaved()
    } catch (problem) { notice(messageOf(problem), true); setSaving(false) }
  }
  return (
    <Modal title={client ? "Modifier le client" : "Ajouter un client"} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Entreprise" name="companyName" defaultValue={client?.companyName} maxLength={255} className="sm:col-span-2" />
        <Field label="Contact" optional name="contactName" defaultValue={client?.contactName} maxLength={255} />
        <Field label="ICE" optional name="taxId" defaultValue={client?.taxId} maxLength={50} />
        <Field label="E-mail" name="email" type="email" defaultValue={client?.email} maxLength={255} />
        <Field label="Téléphone" optional name="phone" type="tel" defaultValue={client?.phone} maxLength={50} />
        <Field label="Adresse" optional name="address" defaultValue={client?.address} maxLength={500} className="sm:col-span-2" />
        <Field label="Ville" optional name="city" defaultValue={client?.city} maxLength={100} />
        <Field label="Code postal" optional name="postalCode" defaultValue={client?.postalCode} maxLength={20} />
        <input type="hidden" name="country" value={client?.country || "Maroc"} />
        <SelectField label="État" name="status" defaultValue={client?.status ?? "active"}>{Object.entries(CLIENT_STATUS).map(([value, { name }]) => <option key={value} value={value}>{name}</option>)}</SelectField>
        <div className="sm:col-span-2"><TextField label="Notes internes" optional name="notes" defaultValue={client?.notes} maxLength={5000} /></div>
        <button type="submit" disabled={saving} className="bouton bouton-plein sm:col-span-2">{saving ? "Enregistrement…" : "Enregistrer"}</button>
      </form>
    </Modal>
  )
}
