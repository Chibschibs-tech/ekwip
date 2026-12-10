import { NextResponse } from "next/server"
import { Resend } from "resend"
import { contactSchema, contactSubjects } from "@/lib/contact"
export async function POST(request: Request) {
  try {
    const origin = request.headers.get("origin")
    if (origin && origin !== new URL(request.url).origin) {
      return NextResponse.json({error:"Origine de la demande non autorisée."},{status:403})
    }
    const raw = await request.text()
    if (raw.length > 12000) return NextResponse.json({error:"Votre message est trop long."},{status:413})
    let body: unknown
    try {body=JSON.parse(raw)} catch {return NextResponse.json({error:"Demande invalide."},{status:400})}
    const parsed = contactSchema.safeParse(body)
    if (!parsed.success || parsed.data.website) return NextResponse.json({error:"Vérifiez vos coordonnées, le sujet et votre message (10 caractères minimum)."},{status:400})
    if (!process.env.RESEND_API_KEY) return NextResponse.json({error:"L’envoi est momentanément indisponible. Écrivez-nous à contact@ekwip.ma ou contactez-nous sur WhatsApp."},{status:503})
    const {name,email,company,phone,subject,message}=parsed.data
    const result = await new Resend(process.env.RESEND_API_KEY).emails.send({
      from: process.env.CONTACT_FROM_EMAIL || "Ekwip <contact@ekwip.ma>",
      to: "sales@ekwip.ma",
      replyTo: email,
      subject: `[Ekwip] ${contactSubjects[subject]}`,
      text: `Nouvelle demande depuis ekwip.ma\n\nSujet : ${contactSubjects[subject]}\nNom : ${name}\nEmail : ${email}\nEntreprise : ${company || "Non renseignée"}\nTéléphone : ${phone || "Non renseigné"}\n\n${message}`,
    })
    if (result.error || !result.data?.id) {
      console.error("Contact email rejected by provider")
      return NextResponse.json({error:"Votre message n’a pas pu être envoyé. Réessayez ou écrivez-nous à contact@ekwip.ma."},{status:502})
    }
    return NextResponse.json({success:true})
  } catch {
    console.error("Contact delivery failed")
    return NextResponse.json({error:"L’envoi a échoué. Contactez-nous à contact@ekwip.ma ou sur WhatsApp."},{status:500})
  }
}
