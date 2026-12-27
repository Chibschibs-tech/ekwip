"use client"

import { adminFetch, messageOf, useAdminData } from "@/components/admin/api"
import { useNotice } from "@/components/admin/notice"

/** Sur la fiche d’un produit : garde le prix de vente saisi à la main lors des mises à jour fournisseurs. Enregistré aussitôt. */
export function PriceLock({ productId }: { productId: string }) {
  const { data, setData } = useAdminData<{ locked: boolean }>("suppliers/locks/" + productId)
  const notice = useNotice()
  if (!data) return null // migration 010 absente : la fiche fonctionne sans verrou
  async function change(locked: boolean) {
    setData(() => ({ locked }))
    try {
      await adminFetch("suppliers/locks/" + productId, { method: "PUT", body: { locked } })
      notice(locked ? "Prix verrouillé : les mises à jour fournisseurs ne le changeront plus." : "Prix déverrouillé : il suivra de nouveau la règle.")
    } catch (problem) { setData(() => ({ locked: !locked })); notice(messageOf(problem), true) }
  }
  return (
    <label className="flex min-h-[44px] cursor-pointer items-start gap-3 py-2">
      <input type="checkbox" checked={data.locked} onChange={event => void change(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#13385c]" />
      <span>Verrouiller ce prix de vente<span className="block text-[13px] text-steel">Les mises à jour fournisseurs ne le changeront pas. Pris en compte aussitôt.</span></span>
    </label>
  )
}
