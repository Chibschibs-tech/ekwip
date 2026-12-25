"use client"

import { useState, type FormEvent } from "react"
import { Field, formText } from "@/components/shop/fields"

export function AccessForm() {
  const [sentTo, setSentTo] = useState("")
  const [problem, setProblem] = useState("")
  const [sending, setSending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const email = formText(new FormData(event.currentTarget), "email")
    setSending(true)
    setProblem("")
    try {
      const response = await fetch("/api/portail/lien", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) })
      if (response.ok) setSentTo(email)
      else setProblem((await response.json().catch(() => null))?.error ?? "Envoi impossible.")
    } catch { setProblem("Envoi impossible. Vérifiez votre connexion.") }
    setSending(false)
  }

  if (sentTo) {
    return (
      <div role="status">
        <h2 className="text-xl">Consultez votre messagerie.</h2>
        <p className="mt-3">Si <b className="[overflow-wrap:anywhere]">{sentTo}</b> correspond à une commande ou à une demande, un lien valable vingt minutes vient de partir.</p>
        <p className="mt-3 text-[15px] text-steel">Rien reçu ? Regardez dans les courriers indésirables, ou essayez une autre adresse.</p>
        <button type="button" onClick={() => setSentTo("")} className="lien mt-4">Utiliser une autre adresse</button>
      </div>
    )
  }
  return (
    <form method="post" onSubmit={submit}>
      <h2 className="mb-4 text-xl">Recevoir mon lien</h2>
      <Field label="Adresse e-mail" name="email" type="email" autoComplete="email" maxLength={254} placeholder="vous@entreprise.ma" />
      {problem && <p role="alert" className="mt-3 text-[15px] text-red-800">{problem}</p>}
      <button type="submit" disabled={sending} className="bouton bouton-plein mt-4 w-full">{sending ? "Envoi…" : "Envoyer le lien"}</button>
    </form>
  )
}
