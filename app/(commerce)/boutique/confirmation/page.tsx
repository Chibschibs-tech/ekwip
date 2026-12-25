import type { Metadata } from "next"
import { ConfirmationView } from "./view"

export const metadata: Metadata = { title: "Commande enregistrée", robots: { index: false, follow: false } }

type Props = { searchParams: Promise<{ commande?: string | string[] }> }

export default async function ConfirmationPage({ searchParams }: Props) {
  const { commande } = await searchParams
  const number = typeof commande === "string" && /^ORD-\d{4}-\d{1,8}$/.test(commande) ? commande : null
  return <ConfirmationView number={number} />
}
