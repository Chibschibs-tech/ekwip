"use client"
import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { Menu, X, User } from "lucide-react"
import { CartIcon } from "@/components/cart/cart-icon"
const navigation = [
  {name:"Équipements",href:"/boutique"}, {name:"Rento",href:"/rento"},
  {name:"Connect",href:"/connect"}, {name:"Tech",href:"/tech"}, {name:"Contact",href:"/contact"},
]
export default function Navbar() {
  const [isMenuOpen,setIsMenuOpen] = useState(false)
  const pathname = usePathname()
  useEffect(()=>{setIsMenuOpen(false)},[pathname])
  useEffect(()=>{
    if (!isMenuOpen) return
    const close=(e:KeyboardEvent)=>{if(e.key==="Escape")setIsMenuOpen(false)}
    document.addEventListener("keydown",close)
    return ()=>document.removeEventListener("keydown",close)
  },[isMenuOpen])
  return <>
    <a href="#contenu" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-white focus:p-3 focus:text-ekwip">Aller au contenu</a>
    <nav aria-label="Navigation principale" className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"><div className="flex justify-between h-[72px] gap-3">
        <Link href="/" aria-label="Ekwip — Accueil" className="flex-shrink-0 flex items-center"><Image src="/images/logo-black.png" alt="Ekwip" width={120} height={40} className="h-8 w-auto" /></Link>
        <div className="hidden lg:flex lg:items-center lg:gap-1">{navigation.map(item=><Link key={item.href} href={item.href} aria-current={pathname===item.href?"page":undefined} className={`px-3 py-3 text-sm font-medium transition-colors ${pathname===item.href?"text-ekwip underline underline-offset-8":"text-slate-600 hover:text-slate-900"}`}>{item.name}</Link>)}</div>
        <div className="hidden lg:flex lg:items-center lg:gap-3"><CartIcon /><Link href="/portail-client" aria-label="Portail client" className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-slate-100"><User className="h-5 w-5" /></Link><Link href="/contact" className="inline-flex items-center justify-center rounded-lg bg-ekwip px-5 py-3 text-sm font-semibold text-white hover:bg-[#162d42]">Parlons de votre projet</Link></div>
        <div className="flex items-center gap-1 lg:hidden"><CartIcon /><Link href="/portail-client" aria-label="Portail client" className="inline-flex h-11 w-11 items-center justify-center"><User className="h-5 w-5" /></Link><button type="button" aria-label={isMenuOpen?"Fermer le menu":"Ouvrir le menu"} aria-expanded={isMenuOpen} aria-controls="navigation-mobile" onClick={()=>setIsMenuOpen(!isMenuOpen)} className="inline-flex h-11 w-11 items-center justify-center text-slate-800">{isMenuOpen?<X className="h-6 w-6" />:<Menu className="h-6 w-6" />}</button></div>
      </div></div>
      {isMenuOpen&&<div id="navigation-mobile" className="lg:hidden border-t border-slate-200 bg-white max-h-[calc(100dvh-72px)] overflow-y-auto"><div className="px-5 py-4">{navigation.map(item=><Link key={item.href} href={item.href} onClick={()=>setIsMenuOpen(false)} aria-current={pathname===item.href?"page":undefined} className="block border-b border-slate-100 py-3.5 text-base font-medium text-slate-800">{item.name}</Link>)}<Link href="/contact" onClick={()=>setIsMenuOpen(false)} className="block mt-5 rounded-lg bg-ekwip p-3.5 text-center text-sm font-semibold text-white">Parlons de votre projet</Link></div></div>}
    </nav>
  </>
}
