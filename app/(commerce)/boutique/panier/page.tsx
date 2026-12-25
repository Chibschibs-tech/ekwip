import type { Metadata } from "next"
import { CartView } from "./view"

export const metadata: Metadata = { title: "Panier", robots: { index: false, follow: true } }

export default function CartPage() {
  return <CartView />
}
