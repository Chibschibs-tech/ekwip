"use client"
import { useEffect, useState, type FormEvent } from "react"
import { contactSubjects } from "@/lib/contact"
import styles from "@/components/corporate/site.module.css"
const emptyForm = {name:"",email:"",company:"",phone:"",subject:"",message:"",website:""}
const fieldClass="mt-2 block min-h-12 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-base text-slate-900 focus:border-ekwip focus:outline-none focus:ring-1 focus:ring-ekwip"
export default function ContactPage() {
  const [form,setForm]=useState(emptyForm)
  const [status,setStatus]=useState<"idle"|"sending"|"sent"|"error">("idle")
  const [error,setError]=useState("")
  useEffect(()=>{
    const subject=new URLSearchParams(window.location.search).get("besoin")
    if(subject&&subject in contactSubjects)setForm(prev=>({...prev,subject}))
  },[])
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if(status==="sending")return
    setStatus("sending");setError("")
    try {
      const response=await fetch("/api/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(form)})
      const result=await response.json()
      if(!response.ok||result.success!==true)throw new Error(result.error||"L’envoi a échoué. Réessayez ou contactez-nous directement.")
      setStatus("sent");setForm(emptyForm)
    } catch(err) {setError(err instanceof Error?err.message:"L’envoi a échoué.");setStatus("error")}
  }
  function update(name:string,value:string){setForm(prev=>({...prev,[name]:value}))}
  return <div className={styles.site}>
    <section className={styles.hero}><div className={styles.container}><p className={styles.eyebrow}>Contact · Casablanca</p><h1>Parlons de votre besoin.</h1><p className={styles.lead}>Décrivez votre contexte et ce que vous souhaitez faire avancer. Nous reviendrons vers vous pour préciser le besoin et les prochaines étapes.</p></div></section>
    <section className={styles.section}><div className={`${styles.container} ${styles.split}`}>
      <div><p className={styles.eyebrow}>Échanger avec Ekwip</p><h2>Commençons par<br />une conversation.</h2><div className="space-y-7 mt-8 text-slate-600"><div><p className="text-xs uppercase tracking-widest mb-2">Email</p><a href="mailto:contact@ekwip.ma" className="block text-lg font-medium text-slate-900 underline underline-offset-4">contact@ekwip.ma</a><a href="mailto:sales@ekwip.ma" className="block mt-1">sales@ekwip.ma</a></div><div><p className="text-xs uppercase tracking-widest mb-2">Téléphone & WhatsApp</p><a href="tel:+212660703622" className="block text-lg font-medium text-slate-900">06 60 70 36 22</a><a href="https://wa.me/212660703622" target="_blank" rel="noopener noreferrer" className="inline-block mt-2 underline underline-offset-4">Discuter sur WhatsApp</a></div><div><p className="text-xs uppercase tracking-widest mb-2">Nous trouver</p><p>30 Bd Rahal El Meskini<br />Casablanca, Maroc</p></div><div><p className="text-xs uppercase tracking-widest mb-2">Horaires</p><p>Lundi – Vendredi : 9h – 18h<br />Samedi : 9h – 13h</p></div></div></div>
      <div className="min-w-0"><h2 className="!text-2xl">Présentez-nous votre projet</h2><p className="text-slate-600 mb-7">Quelques lignes suffisent pour commencer. Les champs marqués d’un astérisque sont obligatoires.</p>
        {status==="sent"?<div role="status" className="rounded-xl border border-slate-300 bg-slate-50 p-7"><h3>Votre message a été transmis.</h3><p className="text-slate-600">Merci. Notre équipe reviendra vers vous pour préciser votre demande.</p><button type="button" onClick={()=>setStatus("idle")} className="mt-5 underline underline-offset-4">Envoyer un autre message</button></div>:<form onSubmit={submit} className="space-y-6">
          <div className="grid sm:grid-cols-2 gap-5"><label className="text-sm font-medium">Nom complet *<input name="name" autoComplete="name" required minLength={2} maxLength={120} value={form.name} onChange={e=>update("name",e.target.value)} className={fieldClass}/></label><label className="text-sm font-medium">Email *<input name="email" type="email" autoComplete="email" required maxLength={254} value={form.email} onChange={e=>update("email",e.target.value)} className={fieldClass}/></label></div>
          <div className="grid sm:grid-cols-2 gap-5"><label className="text-sm font-medium">Entreprise<input name="company" autoComplete="organization" maxLength={180} value={form.company} onChange={e=>update("company",e.target.value)} className={fieldClass}/></label><label className="text-sm font-medium">Téléphone<input name="phone" type="tel" autoComplete="tel" maxLength={40} value={form.phone} onChange={e=>update("phone",e.target.value)} className={fieldClass}/></label></div>
          <label className="block text-sm font-medium">Votre besoin *<select name="subject" required value={form.subject} onChange={e=>update("subject",e.target.value)} className={fieldClass}><option value="" disabled>Sélectionnez un sujet</option>{Object.entries(contactSubjects).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
          <label className="block text-sm font-medium">Votre message *<textarea name="message" required minLength={10} maxLength={5000} rows={5} value={form.message} onChange={e=>update("message",e.target.value)} placeholder="Votre contexte, les usages à couvrir et votre calendrier…" className={fieldClass}/></label>
          <div className="hidden" aria-hidden="true"><label>Site internet<input name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={e=>update("website",e.target.value)}/></label></div>
          <p className="text-xs text-slate-500 leading-relaxed">Vos coordonnées sont utilisées pour traiter votre demande et vous répondre. <a href="/politique-confidentialite" className="underline">Informations sur vos données</a>.</p>
          {status==="error"&&<p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}
          <button type="submit" disabled={status==="sending"} className={`${styles.primary} disabled:opacity-60 w-full sm:w-auto`}>{status==="sending"?"Envoi en cours…":"Envoyer ma demande"}</button>
        </form>}
      </div>
    </div></section>
  </div>
}
