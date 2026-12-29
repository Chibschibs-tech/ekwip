import { Resend } from "resend"
import { formatPrice } from "./commerce"
import type { Demande } from "./demandes"

const team = "sales@ekwip.ma"
const sender = "Ekwip <contact@ekwip.ma>"
const phone = "+212 6 60 70 36 22"
const office = "30 boulevard Rahal El Meskini, Casablanca"
const site = "https://ekwip.ma"
const escapeHtml = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;")

// Seules les adresses du site deviennent cliquables, jamais celles qu’un visiteur aurait saisies.
const linkify = (html: string) => html.replace(/https:\/\/ekwip\.ma\/[\w\-./?=%]*/g,
  url => `<a style="color:#135780" href="${url}">${url.length > 60 ? (url.includes("/admin/") ? "Choisir mon nouveau mot de passe" : "Ouvrir mon espace client") : url.replace("https://", "")}</a>`)

function render(title: string, reference: string, paragraphs: string[]) {
  const text = [title, "Référence : " + reference, ...paragraphs,
    "L’équipe Ekwip\n" + [team, phone, site, office].join("\n")].join("\n\n")
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f2f6f9;padding:24px 10px">
<table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:white;border-top:4px solid #13385c;font:16px/1.55 Arial,sans-serif;color:#193652">
<tr><td style="padding:30px 7%;overflow-wrap:anywhere">
<a href="https://ekwip.ma"><img width="108" height="34" alt="Ekwip" src="https://ekwip.ma/images/logo-black.png" style="display:block;border:0"></a>
<h1 style="font:700 26px/1.2 Arial,sans-serif;margin:30px 0 8px">${escapeHtml(title)}</h1>
<p style="font:13px/1.5 monospace;color:#496680;margin:0 0 26px">Référence : ${escapeHtml(reference)}</p>
${paragraphs.map(s => '<p style="margin:0 0 16px">' + linkify(escapeHtml(s)).replace(/\r?\n/g,"<br>") + "</p>").join("")}
<div style="border-top:1px solid #dce6ee;margin-top:30px;padding-top:20px;font-size:14px">
<strong style="font-size:17px">L’équipe Ekwip</strong><br>
<a style="color:#135780" href="mailto:${team}">${team}</a> · <a style="color:#135780" href="tel:+212660703622">${phone}</a><br>
<a style="color:#135780" href="https://ekwip.ma">ekwip.ma</a> · ${office}
</div></td></tr></table></body></html>`
  return { html, text }
}

export function messages(d: Demande, ref: string) {
  const internal = [d.name, d.company, d.email, d.phone].filter(Boolean).join("\n")
  const products = d.items.map(i => i.quantity + " × " + i.productName + (i.sku ? " · " + i.sku : "") +
    (i.unitPrice === undefined ? "" : " · " + formatPrice(i.unitPrice) + " HT l’unité")).join("\n")
  const title = d.topic === "commande" ? "Votre commande est enregistrée" :
    d.topic === "devis" ? "Votre demande de devis est enregistrée" :
    d.topic === "rento" ? "Votre demande Rento est enregistrée" : "Nous avons reçu votre demande"
  const next = d.topic === "commande" ? "Nous allons vérifier les disponibilités et les modalités de livraison, puis vous confirmer la commande. Ce message ne confirme ni le paiement ni l’expédition." :
    d.topic === "rento" ? "Nous allons étudier le parc à équiper, la durée de location et les services à prévoir avec vous." :
    d.topic === "devis" ? "Notre équipe va vérifier les références et les quantités demandées avant de vous adresser une proposition." :
    "Notre équipe va étudier votre besoin et vous recontacter pour préciser les prochaines étapes."
  // Le texte libre n’est transmis qu’à l’équipe. L’accusé d’une commande reprend les articles et le total
  // relus dans le catalogue, jamais ce qui a été saisi.
  const summary = d.topic === "commande" && d.total !== undefined
    ? [products, "Total TTC : " + formatPrice(d.total), "Suivre cette commande : " + site + "/portail-client"] : []
  return {
    notification: { from: sender, to: team, replyTo: d.email, subject: d.title + " · " + ref,
      ...render(d.title, ref, [internal, products, d.message].filter(Boolean)) },
    receipt: { from: sender, to: d.email, replyTo: team, subject: "Ekwip · " + title + " · " + ref,
      ...render(title, ref, ["Bonjour,", next, ...summary, "Pour compléter votre demande, répondez directement à cet e-mail."]) },
  }
}

export type Mail = { from: string; to: string; replyTo: string; subject: string; html: string; text: string }

/** Lien de connexion à l’espace client. Le lien est demandé par le destinataire et expire vite. */
export function accessMessage(to: string, link: string, minutes: number): Mail {
  const paragraphs = ["Bonjour,", `Voici votre lien pour ouvrir l’espace client Ekwip. Il est valable ${minutes} minutes :`, link,
    "Si vous n’avez pas demandé ce lien, ignorez ce message : personne ne peut ouvrir l’espace sans lui."]
  return { from: sender, to, replyTo: team, subject: "Ekwip · Votre lien de connexion",
    ...render("Votre espace client", "accès personnel", paragraphs) }
}

/** Lien envoyé à l’adresse du compte d’administration, et à elle seule. */
export function resetMessage(to: string, link: string, minutes: number): Mail {
  const paragraphs = ["Bonjour,", `Voici le lien pour choisir un nouveau mot de passe d’administration. Il est valable ${minutes} minutes et ne sert qu’une fois :`, link,
    "Si vous n’avez pas fait cette demande, ignorez ce message : le mot de passe actuel reste en place."]
  return { from: sender, to, replyTo: team, subject: "Ekwip · Nouveau mot de passe d’administration",
    ...render("Mot de passe oublié", "administration", paragraphs) }
}

export function passwordChangedMessage(to: string): Mail {
  const paragraphs = ["Bonjour,", "Le mot de passe de l’administration Ekwip vient d’être changé. Les sessions déjà ouvertes sont fermées.",
    "Si ce changement ne vient pas de vous, choisissez tout de suite un autre mot de passe : " + site + "/admin/login/oubli"]
  return { from: sender, to, replyTo: team, subject: "Ekwip · Mot de passe d’administration changé",
    ...render("Votre mot de passe a été changé", "administration", paragraphs) }
}

/** Message interne, pour le compte d’administration seulement. */
export const adminMessage = (to: string, title: string, label: string, paragraphs: string[]): Mail =>
  ({ from: sender, to, replyTo: team, subject: title, ...render(title, label, paragraphs) })

type Transport = (message: Mail, key: string) =>
  Promise<{ data?: { id: string } | null; error?: { statusCode?: number | null } | null }>

export const send: Transport = async (message, idempotencyKey) => {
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
