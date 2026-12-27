import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import type { ReactNode } from "react"
import { site } from "@/lib/site"
import "./globals.css"

const inter = localFont({ src: "../public/vitrine/inter.woff", display: "swap", preload: false, variable: "--font-inter" })
const manrope = localFont({ src: "../public/vitrine/manrope.woff", weight: "700", display: "swap", preload: false, variable: "--font-manrope" })

export const metadata: Metadata = {
  metadataBase: new URL(site.origin),
  title: { default: "Ekwip | Conseil, matériel et ingénierie digitale au Maroc", template: "%s · Ekwip" },
  description: "Ekwip accompagne les entreprises au Maroc : transformation digitale, vente et location de matériel informatique.",
  openGraph: { type: "website", locale: "fr_MA", siteName: "Ekwip", images: [site.shareImage] },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/icon.svg" },
  formatDetection: { telephone: false },
}
export const viewport: Viewport = { themeColor: "#ffffff" }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fr" className={`${inter.variable} ${manrope.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  )
}
