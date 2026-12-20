import { Resend } from "resend"
import type { Demande } from "./demandes"

const team = "sales@ekwip.ma"
const sender = "Ekwip <contact@ekwip.ma>"
const phone = "+212 6 60 70 36 22"
const office = "30 boulevard Rahal El Meskini, Casablanca"
const escapeHtml = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;")

function render(title: string, reference: string, paragraphs: string[]) {
  const text = [title, "Référence : " + reference, ...paragraphs,
    "L’équipe Ekwip\n" + [team, phone, "https://ekwip.ma", office].join("\n")].join("\n\n")
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f2f6f9;padding:24px 10px">
<table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:white;border-top:4px solid #13385c;font:16px/1.55 Arial,sans-serif;color:#193652">
<tr><td style="padding:30px 7%;overflow-wrap:anywhere">
<a href="https://ekwip.ma"><img width="108" height="34" alt="Ekwip" src="https://ekwip.ma/images/logo-black.png" style="display:block;border:0"></a>
<h1 style="font:700 26px/1.2 Arial,sans-serif;margin:30px 0 8px">${escapeHtml(title)}</h1>
<p style="font:13px/1.5 monospace;color:#496680;margin:0 0 26px">Référence : ${escapeHtml(reference)}</p>
${paragraphs.map(s => '<p style="margin:0 0 16px">' + escapeHtml(s).replace(/\r?\n/g,"<br>") + "</p>").join("")}
<div style="border-top:1px solid #dce6ee;margin-top:30px;padding-top:20px;font-size:14px">
<strong style="font-size:17px">L’équipe Ekwip</strong><br>
<a style="color:#135780" href="mailto:${team}">${team}</a> · <a style="color:#135780" href="tel:+212660703622">${phone}</a><br>
<a style="color:#135780" href="https://ekwip.ma">ekwip.ma</a> · ${office}
</div></td></tr></table></body></html>`
  return { html, text }
}

export function messages(d: Demande, ref: string) {
  const internal = [d.name, d.company, d.email, d.phone].filter(Boolean).join("\n")
  const products = d.items.map(i => i.quantity + " × " + i.productName + (i.sku ? " · " + i.sku : "")).join("\n")
  const title = d.topic === "commande" ? "Votre commande est enregistrée" :
    d.topic === "devis" ? "Votre demande de devis est enregistrée" :
    d.topic === "rento" ? "Votre demande Rento est enregistrée" : "Nous avons reçu votre demande"
  const next = d.topic === "commande" ? "Nous allons vérifier les disponibilités et les modalités de livraison. Ce message ne confirme ni le paiement ni l’expédition." :
    d.topic === "rento" ? "Nous allons étudier le parc à équiper, la durée de location et les services à prévoir avec vous." :
    d.topic === "devis" ? "Notre équipe va vérifier les références et les quantités demandées avant de vous adresser une proposition." :
    "Notre équipe va étudier votre besoin et vous recontacter pour préciser les prochaines étapes."
  // Only the team sees free-form data. The public receipt never relays a visitor’s content.
  return {
    notification: { from: sender, to: team, replyTo: d.email, subject: d.title + " · " + ref,
      ...render(d.title, ref, [internal, products, d.message].filter(Boolean)) },
    receipt: { from: sender, to: d.email, replyTo: team, subject: "Ekwip · " + title + " · " + ref,
      ...render(title, ref, ["Bonjour,", next, "Pour compléter votre demande, répondez directement à cet e-mail."]) },
  }
}

type Transport = (message: ReturnType<typeof messages>["notification"], key: string) =>
  Promise<{ data?: { id: string } | null; error?: { statusCode?: number | null } | null }>

const send: Transport = async (message, idempotencyKey) => {
  const key = process.env.RESEND_API_KEY?.trim()
  if (!key) return { error: {} }
  const options = { idempotencyKey, signal: AbortSignal.timeout(6000) }
  return new Resend(key).emails.send(message, options)
}

export async function notify(d: Demande, ref: string, transport: Transport = send) {
  const mail = messages(d, ref)
  async function accepted(kind: keyof typeof mail) {
    try {
      const { data, error } = await transport(mail[kind], ref + "/" + kind)
      if (data?.id && !error) return true
      console.warn("Ekwip mail", ref, kind, error?.statusCode ?? "unavailable")
    } catch {
      console.warn("Ekwip mail", ref, kind, "transport unavailable")
    }
    return false
  }
  if (!(await accepted("notification"))) return "unavailable"
  return (await accepted("receipt")) ? "accepted" : "team-only"
}
