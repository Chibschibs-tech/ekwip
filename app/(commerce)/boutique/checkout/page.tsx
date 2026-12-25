import type { Metadata } from "next"
import { CheckoutView } from "./view"

export const metadata: Metadata = { title: "Commander", robots: { index: false, follow: false } }

export default function CheckoutPage() {
  return <CheckoutView />
}
