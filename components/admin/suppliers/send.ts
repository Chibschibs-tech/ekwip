"use client"

import { adminFetch } from "@/components/admin/api"
import { OFFERS_PER_REQUEST, type Offer, type SupplierId } from "@/lib/admin/suppliers/model"

export async function fingerprint(data: ArrayBuffer) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))].map(byte => byte.toString(16).padStart(2, "0")).join("")
}

type ListInput = { supplier: SupplierId; series: string; fileName: string; fileHash: string; date: string; stats: { sheets: number; ignored: number }; offers: Offer[] }

/** Envoie seulement les lignes lues, par paquets : ni le fichier ni ses images ne quittent l’appareil. */
export async function sendList({ offers, ...list }: ListInput, onProgress: (sent: number) => void) {
  const total = offers.length, first = offers.slice(0, OFFERS_PER_REQUEST)
  const { id } = await adminFetch<{ id: string }>("suppliers/lists", { method: "POST", body: { ...list, total, offers: first } })
  onProgress(first.length)
  for (let from = OFFERS_PER_REQUEST; from < total; from += OFFERS_PER_REQUEST) {
    const part = offers.slice(from, from + OFFERS_PER_REQUEST)
    await adminFetch("suppliers/lists/" + id, { method: "POST", body: { from, total, offers: part } })
    onProgress(from + part.length)
  }
  return id
}
