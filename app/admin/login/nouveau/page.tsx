import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { PASSWORD_MIN, readResetToken } from "@/lib/auth/admin"
import { Card } from "../card"
import { NewPasswordForm } from "./form"

export const metadata: Metadata = { title: "Nouveau mot de passe", referrer: "same-origin" }

/** Ouvrir le lien ne change rien : les messageries qui visitent les liens ne l’utilisent pas à votre place. */
export default async function NewPasswordPage({ searchParams }: { searchParams: Promise<{ jeton?: string | string[] }> }) {
  const { jeton } = await searchParams
  const token = typeof jeton === "string" ? jeton : ""
  const email = await readResetToken(token)
  if (!email) redirect("/admin/login/oubli?lien=expire")
  return <Card title="Nouveau mot de passe"><NewPasswordForm token={token} email={email} minimum={PASSWORD_MIN} /></Card>
}
