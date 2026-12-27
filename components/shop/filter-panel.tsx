"use client"

import { ChevronDown, SlidersHorizontal, X } from "lucide-react"
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react"

/** Colonne sur grand écran. Sur téléphone, un bouton l’ouvre en plein écran ; sans JavaScript, elle reste dans la page. */
export function FilterPanel({ total, active, clear, children }: { total: number; active: number; clear: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const closer = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const button = opener.current, root = document.documentElement
    const close = () => setOpen(false)
    const wide = matchMedia("(min-width: 1024px)")
    root.style.overflow = "hidden"
    closer.current?.focus()
    // Le bouton « retour » du téléphone revient à la liste, il ne laisse pas le panneau devant elle.
    addEventListener("popstate", close)
    wide.addEventListener("change", close)
    return () => {
      root.style.overflow = ""
      removeEventListener("popstate", close)
      wide.removeEventListener("change", close)
      button?.focus()
    }
  }, [open])

  function keyboard(event: KeyboardEvent) {
    if (!open) return
    if (event.key === "Escape") setOpen(false)
    if (event.key !== "Tab") return
    const items = [...panel.current!.querySelectorAll<HTMLElement>("button, a[href], input:not([type=hidden]), summary")].filter(item => item.checkVisibility())
    const last = items.at(-1), outside = !panel.current!.contains(document.activeElement)
    if (event.shiftKey && (document.activeElement === items[0] || outside)) { event.preventDefault(); last?.focus() }
    else if (!event.shiftKey && (document.activeElement === last || outside)) { event.preventDefault(); items[0]?.focus() }
  }

  return (
    <div>
      <button ref={opener} type="button" onClick={() => setOpen(true)} aria-expanded={open} aria-controls={id} aria-haspopup="dialog"
        className="avec-js bouton bouton-contour w-full lg:hidden">
        <SlidersHorizontal className="h-[18px] w-[18px]" aria-hidden="true" /> Filtrer
        {active > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-navy px-1.5 text-[13px] text-white"><span className="sr-only">, filtres actifs : </span>{active}</span>}
      </button>
      <div ref={panel} id={id} role={open ? "dialog" : "group"} aria-modal={open || undefined} aria-label="Filtres" onKeyDown={keyboard}
        className={(open ? "flex" : "sans-js hidden") + " fixed inset-0 z-50 flex-col bg-white lg:static lg:z-auto lg:block"}>
        <div className="avec-js flex items-center justify-between border-b border-line py-2 pl-[5.25vw] pr-2 lg:hidden">
          <p className="titre text-xl">Filtres</p>
          <button ref={closer} type="button" onClick={() => setOpen(false)} aria-label="Fermer les filtres" className="grid h-12 w-12 place-items-center rounded-lg hover:bg-mist"><X className="h-6 w-6" aria-hidden="true" /></button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-[5.25vw] pb-6 lg:overflow-visible lg:p-0">{children}</div>
        <div className="avec-js flex items-center gap-4 border-t border-line px-[5.25vw] py-3 pb-[max(12px,env(safe-area-inset-bottom))] lg:hidden">
          {clear}
          {/* Envoie aussi un prix saisi mais pas encore appliqué. */}
          <button type="submit" onClick={() => setOpen(false)} className="bouton bouton-plein flex-1" aria-live="polite">
            {total === 0 ? "Aucun produit" : `Voir ${total} produit${total > 1 ? "s" : ""}`}
          </button>
        </div>
        <noscript><div className="py-5"><button type="submit" className="bouton bouton-plein w-full">Appliquer les filtres</button></div></noscript>
      </div>
    </div>
  )
}

/** Groupe repliable. Il garde son état quand la liste se met à jour. */
export function FilterGroup({ name, selected = 0, initiallyOpen, children }: { name: string; selected?: number; initiallyOpen: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(initiallyOpen)
  return (
    <details open={open} onToggle={event => setOpen(event.currentTarget.open)} className="group/bloc border-b border-line">
      <summary className="flex min-h-[52px] cursor-pointer list-none items-center gap-2 font-display text-[15px] font-bold text-navy [&::-webkit-details-marker]:hidden">
        <span className="flex-1">{name}</span>
        {selected > 0 && <span className="rounded-md bg-[#dceaf6] px-2 py-0.5 text-[13px]"><span className="sr-only">valeurs choisies : </span>{selected}</span>}
        <ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open/bloc:rotate-180" aria-hidden="true" />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  )
}

/** Longue liste : les premières valeurs, puis « Voir plus ». Sans JavaScript, tout est visible. */
export function MoreValues({ name, count, children }: { name: string; count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <>
      <div id={id} className={open ? undefined : "sans-js hidden"}>{children}</div>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-controls={id} className="avec-js lien min-h-[44px] text-[15px]">
        {open ? "Voir moins" : `Voir plus (${count})`}<span className="sr-only"> : {name}</span>
      </button>
    </>
  )
}
