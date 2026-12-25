import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { readLinkToken } from "@/lib/auth/client"

export const metadata: Metadata = { title: "Ouvrir mon espace", robots: { index: false, follow: false }, referrer: "no-referrer" }
type Props = { searchParams: Promise<{ jeton?: string | string[] }> }

/** Page intermédiaire : les messageries qui visitent les liens n’ouvrent pas la session à la place du client. */
export default async function AccessPage({ searchParams }: Props) {
  const { jeton } = await searchParams
  const token = typeof jeton === "string" ? jeton : ""
  const email = readLinkToken(token)
  if (!email) redirect("/portail-client?lien=expire")
  return (
    <div className="cadre min-h-[60vh] py-12 lg:py-20">
      <h1 className="text-3xl lg:text-5xl">Ouvrir mon espace client</h1>
      <p className="mt-4 text-steel">Vous allez vous connecter avec l’adresse <b className="text-ink [overflow-wrap:anywhere]">{email}</b>.</p>
      <form method="post" action="/api/portail/session" className="mt-6">
        <input type="hidden" name="jeton" value={token} />
        <button type="submit" className="bouton bouton-plein">Continuer</button>
      </form>
    </div>
  )
}
