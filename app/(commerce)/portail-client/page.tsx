import type { Metadata } from "next"
import { cookies } from "next/headers"
import Link from "next/link"
import { CLIENT_COOKIE, readClientSession } from "@/lib/auth/client"
import { formatPrice } from "@/lib/commerce"
import { clientHistory } from "@/lib/portal"
import { site, whatsapp } from "@/lib/site"
import { AccessForm } from "./access-form"
import { Reorder } from "./reorder"

export const metadata: Metadata = { title: "Espace client", description: "Suivez vos commandes et vos demandes de devis Ekwip.", robots: { index: false, follow: false } }

type Props = { searchParams: Promise<{ lien?: string | string[] }> }
const date = (value: string) => new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "Africa/Casablanca" }).format(new Date(value))

export default async function PortalPage({ searchParams }: Props) {
  const email = readClientSession((await cookies()).get(CLIENT_COOKIE)?.value)
  return email ? <History email={email} /> : <Welcome expired={(await searchParams).lien === "expire"} />
}

function Welcome({ expired }: { expired: boolean }) {
  return (
    <div className="cadre grid gap-8 py-9 lg:grid-cols-[1fr_440px] lg:gap-[8%] lg:py-20">
      <div>
        <p className="repere">Espace client</p>
        <h1 className="mt-5 text-[32px] lg:text-5xl">Suivez vos commandes et vos devis.</h1>
        <p className="mt-4 max-w-[56ch] text-steel lg:text-lg">Saisissez l’adresse e-mail utilisée pour votre commande ou votre demande. Nous vous envoyons un lien de connexion, sans mot de passe à retenir.</p>
        <p className="mt-5 text-steel">Besoin d’aide sur un matériel ? <a href={whatsapp()} rel="noopener noreferrer" className="lien">Écrivez-nous sur WhatsApp</a> ou appelez le <a href={"tel:" + site.phone} className="lien">{site.phoneLabel}</a>.</p>
      </div>
      <div className="panneau self-start bg-mist">
        {expired && <p role="alert" className="mb-5 rounded-lg border-l-4 border-[#c98a12] bg-white p-3">Ce lien n’est plus valable. Demandez-en un nouveau ci-dessous.</p>}
        <AccessForm />
      </div>
    </div>
  )
}

async function History({ email }: { email: string }) {
  const history = await clientHistory(email).catch(error => { console.error("Ekwip: espace client", error); return null })
  return (
    <div className="cadre py-7 lg:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-3xl lg:text-5xl">Mon espace</h1><p className="mt-2 text-steel [overflow-wrap:anywhere]">{email}</p></div>
        <form method="post" action="/api/portail/session"><button name="action" value="fermer" className="bouton bouton-contour min-h-[44px] py-2 text-sm">Fermer ma session</button></form>
      </div>
      {!history ? <p role="alert" className="panneau mt-7">Vos informations ne sont pas accessibles pour le moment. Réessayez dans un instant ou écrivez à <a className="lien" href={"mailto:" + site.sales}>{site.sales}</a>.</p> : (
        <div className="mt-8 grid gap-9 lg:grid-cols-2 lg:gap-[5%]">
          <section aria-labelledby="commandes">
            <h2 id="commandes" className="text-2xl">Commandes</h2>
            {history.orders.length === 0 && <p className="mt-4 text-steel">Aucune commande pour le moment. <Link href="/boutique" className="lien">Parcourir la boutique</Link></p>}
            <ul className="mt-4 space-y-4">
              {history.orders.map(order => (
                <li key={order.number} className="panneau">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div><h3 className="text-lg">{order.number}</h3><p className="text-[13px] text-steel">{date(order.createdAt)}</p></div>
                    <p className={"rounded-md px-2.5 py-1 text-sm font-bold " + (order.closed ? "bg-[#e8eef4] text-[#39516a]" : "bg-[#dceaf6] text-[#1b4a78]")}>{order.state}</p>
                  </div>
                  <ul className="my-3 divide-y divide-line border-y border-line text-[15px]">{order.items.map((item, index) => <li key={index} className="flex justify-between gap-4 py-2"><span>{item.quantity} × {item.name}</span><span className="shrink-0 tabular-nums">{formatPrice(item.total)}</span></li>)}</ul>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p><span className="text-steel">Total TTC </span><b className="font-display tabular-nums">{formatPrice(order.total)}</b></p>
                    <Reorder items={order.items.flatMap(({ productId, ...item }) => (productId ? { ...item, id: productId } : []))} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="demandes">
            <h2 id="demandes" className="text-2xl">Demandes</h2>
            {history.requests.length === 0 && <p className="mt-4 text-steel">Aucune demande pour le moment. <Link href="/contact" className="lien">Nous écrire</Link></p>}
            <ul className="mt-4 space-y-4">
              {history.requests.map(request => (
                <li key={request.id} className="panneau">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div><h3 className="text-lg">{request.subject}</h3><p className="text-[13px] text-steel">{request.id} · {date(request.createdAt)}</p></div>
                    <p className="rounded-md bg-[#dceaf6] px-2.5 py-1 text-sm font-bold text-[#1b4a78]">{request.state}</p>
                  </div>
                  {request.items.length > 0 && <ul className="mt-3 text-[15px]">{request.items.map((item: { name: string; quantity: number }, index: number) => <li key={index}>{item.quantity} × {item.name}</li>)}</ul>}
                  {request.message && <p className="mt-3 line-clamp-4 whitespace-pre-line text-[15px] text-steel [overflow-wrap:anywhere]">{request.message}</p>}
                  <a href={`mailto:${site.sales}?subject=${encodeURIComponent("Suivi de ma demande " + request.id)}`} className="lien mt-3 inline-block text-[15px]">Compléter cette demande</a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  )
}
