import type { ReactNode } from "react"
import { Mesure } from "@/components/mesure"
import { Footer } from "@/components/shop/footer"
import { Header } from "@/components/shop/header"

export default function CommerceLayout({ children }: { children: ReactNode }) {
  return (
    <div className="shop flex min-h-screen flex-col">
      <a href="#contenu" className="fixed left-5 top-[-100px] z-50 bg-white p-3 focus:top-0">Aller au contenu</a>
      <Header />
      <main id="contenu" tabIndex={-1} className="flex-1 outline-none">{children}</main>
      <Footer />
      <Mesure />
    </div>
  )
}
