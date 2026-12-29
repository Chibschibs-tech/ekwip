"use client"

import { Menu, Search, ShoppingCart, User, X } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { useCart } from "./cart-store"
import { ShopSearch } from "./search"

const links = [
  { name: "Boutique", href: "/boutique" },
  { name: "Marques", href: "/marques" },
  { name: "Rento", href: "/rento" },
  { name: "Expertises", href: "/expertises" },
  { name: "Contact", href: "/contact" },
]

export function Header() {
  const pathname = usePathname()
  const { count } = useCart()
  const [openOn, setOpenOn] = useState<string | null>(null)
  const [searching, setSearching] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const open = openOn === pathname // changer de page ferme le menu
  const active = (href: string) => pathname === href || pathname.startsWith(href + "/")

  useEffect(() => {
    if (!open) return
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpenOn(null); toggle.current?.focus() } }
    document.addEventListener("keydown", close)
    return () => document.removeEventListener("keydown", close)
  }, [open])

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <div className="cadre flex h-[62px] items-center justify-between gap-4 lg:h-[76px] lg:gap-8">
        <Link href="/" aria-label="Ekwip, accueil" className="shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo-ekwip.webp" alt="Ekwip" width={115} height={36} className="h-auto w-[94px] lg:w-[114px]" />
        </Link>

        <nav aria-label="Navigation principale" className="hidden items-center gap-6 font-display text-[15px] font-bold lg:flex xl:gap-8">
          {links.map(link => (
            <Link key={link.href} href={link.href} aria-current={active(link.href) ? "page" : undefined}
              className="py-3 transition-colors hover:text-blue aria-[current=page]:text-blue">{link.name}</Link>
          ))}
        </nav>

        <div className="flex items-center gap-0.5 sm:gap-1.5 lg:flex-1 lg:justify-end">
          <ShopSearch className="mr-2 hidden w-full max-w-[290px] lg:block" />
          <button type="button" onClick={() => { setSearching(!searching); setOpenOn(null) }} aria-expanded={searching} aria-controls="recherche-boutique"
            aria-label="Rechercher" className="grid h-11 w-11 place-items-center rounded-lg text-navy hover:bg-mist lg:hidden">
            <Search className="h-[22px] w-[22px]" aria-hidden="true" />
          </button>
          <Link href="/portail-client" className="grid h-11 w-11 place-items-center rounded-lg text-navy hover:bg-mist" aria-label="Espace client">
            <User className="h-[22px] w-[22px]" aria-hidden="true" />
          </Link>
          <Link href="/boutique/panier" className="relative grid h-11 w-11 place-items-center rounded-lg text-navy hover:bg-mist"
            aria-label={count ? `Panier, ${count} article${count > 1 ? "s" : ""}` : "Panier vide"}>
            <ShoppingCart className="h-[22px] w-[22px]" aria-hidden="true" />
            {count > 0 && (
              <span aria-hidden="true" className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-blue px-1 font-display text-[11px] font-bold text-white">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </Link>
          <Link href="/contact?sujet=achat" className="bouton bouton-plein ml-2 hidden min-h-[42px] shrink-0 py-2 text-sm xl:inline-flex">Demander un devis</Link>
          <button ref={toggle} type="button" onClick={() => { setOpenOn(open ? null : pathname); setSearching(false) }} aria-expanded={open} aria-controls="menu-boutique"
            aria-label="Menu" className="grid h-11 w-11 place-items-center rounded-lg text-navy hover:bg-mist lg:hidden">
            {open ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div id="recherche-boutique" hidden={!searching} className="cadre pb-3 lg:hidden">
        {searching && <ShopSearch autoFocus onDone={() => setSearching(false)} />}
      </div>

      <nav id="menu-boutique" aria-label="Menu" hidden={!open} className="absolute inset-x-0 top-full border-b border-line bg-white shadow-xl lg:hidden">
        <div className="cadre pb-6 pt-2">
          {links.map(link => (
            <Link key={link.href} href={link.href} onClick={() => setOpenOn(null)} aria-current={active(link.href) ? "page" : undefined}
              className="block border-b border-line py-3.5 font-display text-lg font-bold aria-[current=page]:text-blue">{link.name}</Link>
          ))}
          <Link href="/contact?sujet=achat" className="bouton bouton-plein mt-5 w-full">Demander un devis</Link>
        </div>
      </nav>
    </header>
  )
}
