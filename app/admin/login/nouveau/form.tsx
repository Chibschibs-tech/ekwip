"use client"

import Link from "next/link"
import { useState, type FormEvent } from "react"
import { Field } from "@/components/shop/fields"

export function NewPasswordForm({ token, email, minimum }: { token: string; email: string; minimum: number }) {
  const [visible, setVisible] = useState(false)
  const [problem, setProblem] = useState("")
  const [expired, setExpired] = useState(false)
  const [sending, setSending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = String(new FormData(event.currentTarget).get("password") ?? "")
    setSending(true)
    setProblem("")
    try {
      const response = await fetch("/api/admin/password", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ token, password }) })
      if (response.ok) { window.location.replace("/admin/login?change=ok"); return }
      setExpired(response.status === 410)
      setProblem((await response.json().catch(() => null))?.error ?? "Enregistrement impossible.")
    } catch { setProblem("Enregistrement impossible. Vérifiez votre réseau.") }
    setSending(false)
  }

  return (
    <form method="post" onSubmit={submit} className="mt-6 space-y-4">
      <Field label="Compte" name="email" type="email" value={email} readOnly autoComplete="username" />
      <Field label="Nouveau mot de passe" name="password" type={visible ? "text" : "password"} autoComplete="new-password" minLength={minimum} maxLength={200}
        hint={`${minimum} caractères au minimum. Utilisez un mot de passe réservé à cet accès.`} />
      <label className="flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} className="h-5 w-5" />Afficher le mot de passe</label>
      {problem && <p role="alert" className="text-red-800">{problem} {expired && <Link href="/admin/login/oubli" className="lien">Recevoir un autre lien</Link>}</p>}
      <button type="submit" disabled={sending} className="bouton bouton-plein w-full">{sending ? "Enregistrement…" : "Enregistrer"}</button>
    </form>
  )
}
