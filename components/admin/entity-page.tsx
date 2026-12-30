"use client"

import { useMemo, useState, type FormEvent, type ReactNode } from "react"
import { adminFetch, messageOf, useAdminData } from "./api"
import { useNotice } from "./notice"
import { Loading, Modal, PageTitle, slim, TableBox } from "./ui"

type Entity = { id: string }

/** Liste, création, modification et suppression : catégories, marques, attributs et slides. */
export function EntityPage<T extends Entity>({ path, title, intro, add, name, columns, form, wide, above }: {
  path: string; title: string; intro?: string; add: string; wide?: boolean
  /** Contenu placé au-dessus de la liste ; reçoit de quoi la recharger. */
  above?: (reload: () => void) => ReactNode
  name: (item: T) => string
  columns: { title: string; render: (item: T) => ReactNode }[]
  form: (item: T | null) => { fields: ReactNode; read: (data: FormData) => object }
}) {
  const { data, error, reload } = useAdminData<T[]>(path)
  const notice = useNotice()
  const [query, setQuery] = useState("")
  const [editing, setEditing] = useState<T | "new" | null>(null)
  const shown = useMemo(() => (data ?? []).filter(item => name(item).toLowerCase().includes(query.trim().toLowerCase())), [data, query, name])

  async function remove(item: T) {
    if (!window.confirm(`Supprimer définitivement « ${name(item)} » ?`)) return
    try { await adminFetch(`${path}/${item.id}`, { method: "DELETE" }); notice("Suppression effectuée."); reload() } catch (problem) { notice(messageOf(problem), true) }
  }
  return (
    <>
      <PageTitle title={title} intro={intro}><button type="button" onClick={() => setEditing("new")} className="bouton bouton-plein">{add}</button></PageTitle>
      {above?.(reload)}
      {!data ? <Loading error={error} retry={reload} /> : (
        <>
          {data.length > 8 && <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Rechercher…" aria-label="Rechercher" className="champ mb-5 h-11 max-w-sm" />}
          {shown.length === 0 ? <p className="panneau text-steel">Rien à afficher pour le moment.</p> : (
            <TableBox>
              <thead><tr>{columns.map(column => <th key={column.title}>{column.title}</th>)}<th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>{shown.map(item => <tr key={item.id}>{columns.map(column => <td key={column.title}>{column.render(item)}</td>)}
                <td className="whitespace-nowrap text-right"><button type="button" onClick={() => setEditing(item)} aria-label={"Modifier " + name(item)} className={"bouton bouton-contour " + slim}>Modifier</button><button type="button" onClick={() => remove(item)} aria-label={"Supprimer " + name(item)} className="ml-3 min-h-[40px] text-sm text-red-800 underline underline-offset-4">Supprimer</button></td></tr>)}</tbody>
            </TableBox>
          )}
        </>
      )}
      {editing && <Editor key={editing === "new" ? "new" : editing.id} item={editing === "new" ? null : editing} path={path} title={editing === "new" ? add : name(editing)} form={form} wide={wide} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload() }} />}
    </>
  )
}

function Editor<T extends Entity>({ item, path, title, form: Form, wide, onClose, onSaved }: {
  item: T | null; path: string; title: string; form: (item: T | null) => { fields: ReactNode; read: (data: FormData) => object }; wide?: boolean; onClose: () => void; onSaved: () => void
}) {
  const notice = useNotice()
  const [saving, setSaving] = useState(false)
  const [refusal, setRefusal] = useState("")
  const useForm = Form // chaque formulaire peut utiliser ses propres états
  const { fields, read } = useForm(item)
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setRefusal("")
    try {
      await adminFetch(item ? `${path}/${item.id}` : path, { method: item ? "PUT" : "POST", body: read(new FormData(event.currentTarget)) })
      notice("Enregistré.")
      onSaved()
    } catch (problem) { setRefusal(messageOf(problem)); setSaving(false) }
  }
  return (
    <Modal title={title} onClose={onClose} wide={wide}>
      <form onSubmit={submit} className="space-y-4">{fields}{refusal && <p role="alert" className="rounded-lg bg-[#fbe3e1] p-3.5 text-[#8c1d13]">{refusal}</p>}<button type="submit" disabled={saving} className="bouton bouton-plein w-full">{saving ? "Enregistrement…" : "Enregistrer"}</button></form>
    </Modal>
  )
}
