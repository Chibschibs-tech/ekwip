"use client"

import Link from "next/link"
import { useState, type FormEvent } from "react"
import { Field, formText } from "@/components/shop/fields"

export function LoginForm({ next }: { next: string }) {
  const [problem, setProblem] = useState("")
  const [sending, setSending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setSending(true)
    setProblem("")
    try {
      const response = await fetch("/api/admin/session", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: formText(data, "email"), password: String(data.get("password") ?? "") }),
      })
      if (response.ok) { window.location.assign(next); return }
      setProblem((await response.json().catch(() => null))?.error ?? "Connexion impossible.")
    } catch {
      setProblem("Connexion impossible. Vérifiez votre réseau.")
    }
    setSending(false)
  }

  return (
    <form method="post" onSubmit={submit} className="mt-6 space-y-4">
      <Field label="Adresse e-mail" name="email" type="email" autoComplete="username" />
      <Field label="Mot de passe" name="password" type="password" autoComplete="current-password" maxLength={200} />
      {problem && <p role="alert" className="text-red-800">{problem}</p>}
      <button type="submit" disabled={sending} className="bouton bouton-plein w-full">{sending ? "Connexion…" : "Se connecter"}</button>
      <p><Link href="/admin/login/oubli" className="lien">Mot de passe oublié ?</Link></p>
    </form>
  )
}
