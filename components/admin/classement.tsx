"use client"

import { useState } from "react"
import type { classementState } from "@/lib/admin/classement"
import { adminFetch, messageOf, useAdminData } from "./api"
import { useNotice } from "./notice"

type State = Awaited<ReturnType<typeof classementState>>
const several = (count: number, one: string, many: string) => `${count} ${count > 1 ? many : one}`

/** Classement proposé : un bouton pour l’appliquer, un autre pour revenir en arrière. */
export function Classement({ onDone }: { onDone: () => void }) {
  const { data, reload } = useAdminData<State>("classement")
  const notice = useNotice()
  const [busy, setBusy] = useState(false)
  if (!data) return null
  const waiting = data.waiting.categories + data.waiting.brands, done = data.done.categories + data.done.brands
  if (!waiting && !done) return null

  async function run(action: "appliquer" | "annuler") {
    if (!window.confirm(action === "appliquer" ? "Appliquer le classement proposé à la boutique ?" : "Remettre les catégories et les marques d’avant ?")) return
    setBusy(true)
    try {
      await adminFetch("classement", { method: "POST", body: { action } })
      notice(action === "appliquer" ? "Classement appliqué. La boutique est à jour." : "Classement annulé.")
      reload()
      onDone()
    } catch (problem) { notice(messageOf(problem), true) }
    setBusy(false)
  }
  return (
    <section className="panneau mb-6" aria-labelledby="classement">
      <h2 id="classement" className="text-xl">Classement proposé</h2>
      {waiting > 0 && <>
        <p className="mt-2 max-w-[72ch]">{several(data.waiting.categories, "produit change", "produits changent")} de catégorie et {several(data.waiting.brands, "marque est corrigée ou complétée", "marques sont corrigées ou complétées")}. Exemple : les écrans rangés avec les ordinateurs de bureau vont dans « Écrans et moniteurs ».</p>
        <p className="mt-2 max-w-[72ch] text-steel">Catégories créées : {data.created.join(", ")}.</p>
      </>}
      {done > 0 && <p className="mt-2 max-w-[72ch] text-steel">Déjà fait : {several(data.done.categories, "produit déplacé", "produits déplacés")}, {several(data.done.brands, "marque corrigée", "marques corrigées")}.</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        {waiting > 0 && <button type="button" disabled={busy} onClick={() => run("appliquer")} className="bouton bouton-plein w-full sm:w-auto">{busy ? "Un instant…" : "Appliquer le classement"}</button>}
        {done > 0 && <button type="button" disabled={busy} onClick={() => run("annuler")} className="bouton bouton-contour w-full sm:w-auto">Annuler le classement</button>}
      </div>
    </section>
  )
}
