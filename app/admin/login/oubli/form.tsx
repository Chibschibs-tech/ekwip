"use client"

import Link from "next/link"
import { useState, type FormEvent } from "react"
import { Field, formText } from "@/components/shop/fields"

export function ForgotForm({ minutes }: { minutes: number }) {
  const [sentTo, setSentTo] = useState("")
  const [problem, setProblem] = useState("")
  const [sending, setSending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const email = formText(new FormData(event.currentTarget), "email")
    setSending(true)
    setProblem("")
    try {
      const response = await fetch("/api/admin/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) })
      if (response.ok) setSentTo(email)
      else setProblem((await response.json().catch(() => null))?.error ?? "Envoi impossible.")
    } catch { setProblem("Envoi impossible. Vérifiez votre réseau.") }
    setSending(false)
  }

  if (sentTo) {
    return (
      <div role="status" className="mt-5 space-y-3">
        <p>Si <b className="[overflow-wrap:anywhere]">{sentTo}</b> est l’adresse du compte d’administration, un lien valable {minutes} minutes vient de partir.</p>
        <p className="text-[15px] text-steel">Rien reçu ? Regardez dans les courriers indésirables, puis vérifiez l’adresse.</p>
        <p className="flex flex-wrap gap-x-6 gap-y-2 pt-2"><button type="button" onClick={() => setSentTo("")} className="lien">Utiliser une autre adresse</button><Link href="/admin/login" className="lien">Se connecter</Link></p>
      </div>
    )
  }
  return (
    <form method="post" onSubmit={submit} className="mt-5 space-y-4">
      <p className="text-steel">Saisissez l’adresse du compte d’administration. Vous recevrez un lien pour choisir un nouveau mot de passe.</p>
      <Field label="Adresse e-mail" name="email" type="email" autoComplete="username" maxLength={254} />
      {problem && <p role="alert" className="text-red-800">{problem}</p>}
      <button type="submit" disabled={sending} className="bouton bouton-plein w-full">{sending ? "Envoi…" : "Envoyer le lien"}</button>
      <p><Link href="/admin/login" className="lien">Revenir à la connexion</Link></p>
    </form>
  )
}
