import type { Metadata } from "next"
import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { ADMIN_COOKIE, adminConfigured, readAdminSession } from "@/lib/auth/admin"
import { Card } from "./card"
import { LoginForm } from "./form"

export const metadata: Metadata = { title: "Connexion" }
type Props = { searchParams: Promise<{ suite?: string | string[]; change?: string | string[] }> }

export default async function LoginPage({ searchParams }: Props) {
  const { suite, change } = await searchParams
  // Uniquement une page de l’administration : jamais une adresse extérieure.
  const next = typeof suite === "string" && /^\/admin(\/[\w\-/]*)?$/.test(suite) ? suite : "/admin"
  if (await readAdminSession((await cookies()).get(ADMIN_COOKIE)?.value)) redirect(next)
  return (
    <Card title="Administration">
      {change === "ok" && <p role="status" className="mt-5 rounded-lg border-l-4 border-green-700 bg-mist p-4">Votre mot de passe est changé. Connectez-vous avec le nouveau.</p>}
      {adminConfigured() ? <LoginForm next={next} /> : (
        <div role="alert" className="mt-5 rounded-lg border-l-4 border-red-700 bg-mist p-4">
          <p className="titre">L’accès n’est pas encore configuré.</p>
          <p className="mt-2 text-steel">Renseignez <code>ADMIN_EMAIL</code>, <code>ADMIN_PASSWORD_HASH</code> et <code>SESSION_SECRET</code> dans l’hébergement, puis redéployez. La commande <code>pnpm admin:password</code> prépare ces trois valeurs.</p>
        </div>
      )}
    </Card>
  )
}
