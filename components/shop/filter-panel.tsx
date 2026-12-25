"use client"

import { SlidersHorizontal } from "lucide-react"
import { useId, useState, type ReactNode } from "react"

/** Toujours visible sur grand écran, replié derrière un bouton sur téléphone. */
export function FilterPanel({ initiallyOpen, children }: { initiallyOpen: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initiallyOpen)
  const id = useId()
  return (
    <>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={id}
        className="mt-2 inline-flex min-h-[44px] items-center gap-2 font-display text-[15px] font-bold text-navy lg:hidden">
        <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden="true" /> Trier et filtrer
      </button>
      <div id={id} className={(open ? "grid" : "hidden lg:grid") + " mt-2 gap-3 rounded-2xl border border-line bg-mist p-4 sm:grid-cols-2 lg:mt-4 lg:grid-cols-[1fr_1fr_1.1fr_auto]"}>{children}</div>
    </>
  )
}
