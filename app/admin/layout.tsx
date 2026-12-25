import type { Metadata } from "next"
import type { ReactNode } from "react"

export const metadata: Metadata = {
  title: { default: "Administration", template: "%s · Administration Ekwip" },
  robots: { index: false, follow: false },
}

export default function Layout({ children }: { children: ReactNode }) {
  return <div className="shop min-h-screen bg-mist text-[15px]">{children}</div>
}
