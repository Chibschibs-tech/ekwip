import type { Metadata } from "next"
import { RESET_MINUTES } from "@/lib/auth/admin"
import { Card } from "../card"
import { ForgotForm } from "./form"

export const metadata: Metadata = { title: "Mot de passe oublié" }

export default async function ForgotPage({ searchParams }: { searchParams: Promise<{ lien?: string | string[] }> }) {
  const expired = (await searchParams).lien === "expire"
  return (
    <Card title="Mot de passe oublié">
      {expired && <p role="alert" className="mt-5 rounded-lg border-l-4 border-[#c98a12] bg-mist p-4">Ce lien n’est plus valable. Demandez-en un nouveau.</p>}
      <ForgotForm minutes={RESET_MINUTES} />
    </Card>
  )
}
