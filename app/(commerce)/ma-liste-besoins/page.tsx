import type { Metadata } from "next"
import { NeedsListView } from "./view"

export const metadata: Metadata = {
  title: "Ma liste de besoins", description: "Regroupez vos équipements et demandez un seul devis à Ekwip.",
  robots: { index: false, follow: true },
}

export default function NeedsListPage() {
  return <NeedsListView />
}
