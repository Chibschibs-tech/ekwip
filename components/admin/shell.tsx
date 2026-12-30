"use client"

import { BarChart3, FileCheck2, FileSpreadsheet, FolderTree, Image as ImageIcon, Images, Inbox, LogOut, Menu, Package, Scale, ShoppingCart, SlidersHorizontal, Tag, Truck, Users, X } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState, type ReactNode } from "react"
import { NoticeProvider } from "./notice"

const sections = [
  { title: "Activité", links: [
    { name: "Tableau de bord", href: "/admin", icon: BarChart3 },
    { name: "Demandes", href: "/admin/demandes", icon: Inbox },
    { name: "Commandes", href: "/admin/orders", icon: ShoppingCart },
    { name: "Clients", href: "/admin/clients", icon: Users },
  ] },
  { title: "Catalogue", links: [
    { name: "Produits", href: "/admin/catalogue/products", icon: Package },
    { name: "Import et export", href: "/admin/catalogue/products/import-export", icon: FileSpreadsheet },
    { name: "Prix et stock Joutech", href: "/admin/catalogue/prix-joutech", icon: Scale },
    { name: "Mise à jour fournisseurs", href: "/admin/catalogue/fournisseurs", icon: Truck },
    { name: "Ajouter des photos", href: "/admin/catalogue/photos", icon: Images },
    { name: "Compléter les fiches", href: "/admin/catalogue/fiches", icon: FileCheck2 },
    { name: "Catégories", href: "/admin/catalogue/categories", icon: FolderTree },
    { name: "Marques", href: "/admin/catalogue/marques", icon: Tag },
    { name: "Attributs", href: "/admin/catalogue/attributs", icon: SlidersHorizontal },
    { name: "Slides de la boutique", href: "/admin/content/banners", icon: ImageIcon },
  ] },
]
const all = sections.flatMap(section => section.links)

export function AdminShell({ email, children }: { email: string; children: ReactNode }) {
  const pathname = usePathname()
  const [openOn, setOpenOn] = useState<string | null>(null)
  const open = openOn === pathname
  // Le lien le plus précis l’emporte : « Import » ne met pas aussi « Produits » en avant.
  const current = all.filter(link => pathname === link.href || pathname.startsWith(link.href + "/")).sort((a, b) => b.href.length - a.href.length)[0]?.href

  async function signOut() {
    await fetch("/api/admin/session", { method: "DELETE" }).catch(() => {})
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- un vrai rechargement efface les données affichées
    window.location.assign("/admin/login")
  }

  return (
    <div className="lg:grid lg:min-h-screen lg:grid-cols-[250px_1fr]">
      <header className="sticky top-0 z-30 flex h-[62px] items-center justify-between border-b border-line bg-white px-4 lg:hidden">
        <Link href="/admin" className="titre text-lg">Ekwip · Administration</Link>
        <button type="button" onClick={() => setOpenOn(open ? null : pathname)} aria-expanded={open} aria-controls="menu-admin" aria-label="Menu" className="grid h-11 w-11 place-items-center rounded-lg hover:bg-mist">
          {open ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
        </button>
      </header>
      <aside id="menu-admin" className={(open ? "fixed inset-x-0 bottom-0 top-[62px] z-20 flex" : "hidden") + " flex-col overflow-y-auto border-r border-line bg-white p-4 lg:sticky lg:top-0 lg:flex lg:h-screen"}>
        <Link href="/admin" className="mb-6 hidden px-2 pt-2 lg:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/logo-ekwip.webp" alt="Ekwip, administration" width={115} height={36} className="h-auto w-[104px]" />
        </Link>
        <nav aria-label="Administration" className="space-y-6">
          {sections.map(section => (
            <div key={section.title}>
              <p className="px-3 pb-1.5 text-[13px] text-steel">{section.title}</p>
              {section.links.map(({ name, href, icon: Icon }) => (
                <Link key={href} href={href} aria-current={current === href ? "page" : undefined}
                  className="flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-1.5 font-display font-bold leading-tight hover:bg-mist aria-[current=page]:bg-navy aria-[current=page]:text-white">
                  <Icon className="h-[19px] w-[19px] shrink-0" aria-hidden="true" />{name}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="mt-auto pt-8 text-[13px] text-steel">
          <a href="/boutique" target="_blank" rel="noopener" className="block px-3 py-2 hover:text-blue hover:underline">Voir la boutique</a>
          <p className="truncate px-3 py-1" title={email}>{email}</p>
          <button type="button" onClick={signOut} className="flex min-h-[44px] w-full items-center gap-3 rounded-lg px-3 font-display text-[15px] font-bold text-ink hover:bg-mist"><LogOut className="h-[19px] w-[19px]" aria-hidden="true" />Se déconnecter</button>
        </div>
      </aside>
      <main className="min-w-0 p-4 sm:p-6 lg:p-9"><NoticeProvider>{children}</NoticeProvider></main>
    </div>
  )
}
