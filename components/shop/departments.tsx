"use client"

import { useEffect, useRef, useState } from "react"
import { ChevronDown, X } from "lucide-react"
import Link from "next/link"
import type { Category } from "@/lib/catalogue/store"
import { cn } from "@/lib/utils"

/** Les familles, sur toutes les pages de la boutique sauf son accueil, qui les présente en grand. */
export function Departments({ categories, current }: { categories: Category[]; current?: string }) {
  const [open, setOpen] = useState(false)
  const nav = useRef<HTMLElement>(null), strip = useRef<HTMLUListElement>(null), button = useRef<HTMLButtonElement>(null)
  const shown = categories.filter(category => category.count > 0)

  // La famille affichée reste visible dans la bande, même si elle est loin dans la liste.
  useEffect(() => {
    const list = strip.current, active = list?.querySelector<HTMLElement>("[aria-current=page]")
    if (list && active) list.scrollLeft += active.getBoundingClientRect().left - list.getBoundingClientRect().left - 24
  }, [current])

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!nav.current?.contains(event.target as Node)) setOpen(false) }
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); button.current?.focus() } }
    document.addEventListener("pointerdown", outside)
    document.addEventListener("keydown", escape)
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape) }
  }, [open])

  const Icon = open ? X : ChevronDown
  return (
    <nav ref={nav} aria-label="Familles de produits" className="relative z-20 border-b border-line bg-white">
      <div className="cadre flex items-stretch gap-5">
        <button ref={button} type="button" aria-expanded={open} aria-controls="toutes-les-familles" onClick={() => setOpen(!open)}
          className="titre flex min-h-[46px] shrink-0 items-center gap-1.5 border-r border-line pr-4 text-[14.5px] text-navy hover:text-blue">
          <span>Familles</span><Icon aria-hidden="true" className="h-4 w-4" />
        </button>
        <ul ref={strip} className="flex min-w-0 flex-1 gap-6 overflow-x-auto pr-10 [mask-image:linear-gradient(90deg,#000_calc(100%-48px),transparent)] [scrollbar-width:none] max-sm:-mr-[5.25vw] [&::-webkit-scrollbar]:hidden">
          {shown.map(category => (
            <li key={category.id} className="shrink-0">
              <Link href={"/boutique/" + category.slug} aria-current={category.slug === current ? "page" : undefined}
                className="flex min-h-[46px] items-center border-b-2 border-transparent text-[14.5px] text-steel transition-colors hover:text-navy aria-[current=page]:border-navy aria-[current=page]:font-bold aria-[current=page]:text-navy">
                {category.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div id="toutes-les-familles" hidden={!open} className="absolute inset-x-0 top-full max-h-[70vh] overflow-y-auto border-b border-line bg-white shadow-[0_18px_30px_-18px_rgba(16,42,67,.35)]">
        <ul className="cadre grid py-3 min-[480px]:grid-cols-2 min-[480px]:gap-x-8 lg:grid-cols-4 lg:py-5">
          {shown.map(category => (
            <li key={category.id}>
              <Link href={"/boutique/" + category.slug} onClick={() => setOpen(false)} aria-current={category.slug === current ? "page" : undefined}
                className={cn("flex min-h-[46px] items-center justify-between gap-3 border-b border-line text-[15px] text-navy hover:text-blue", category.slug === current && "font-bold")}>
                {category.name}<span className="text-[13px] font-normal tabular-nums text-steel">{category.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  )
}
