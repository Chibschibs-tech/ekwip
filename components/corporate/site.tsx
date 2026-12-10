import type { ReactNode } from "react"
import Link from "next/link"
import Navbar from "@/components/navbar"
import Footer from "@/components/footer"
import styles from "./site.module.css"
export { styles }

export function CorporatePage({ children }: { children: ReactNode }) {
  return <div><Navbar /><main id="contenu" className={styles.site}>{children}</main><Footer /></div>
}
export function Hero({ eyebrow, title, description, subject, children }: { eyebrow: string; title: ReactNode; description: string; subject?: string; children?: ReactNode }) {
  return <section className={styles.hero}><div className={styles.container}><div className={styles.heroGrid}><div>
    <p className={styles.eyebrow}>{eyebrow}</p><h1>{title}</h1><p className={styles.lead}>{description}</p>
    <div className={styles.actions}><Link className={styles.primary} href={subject ? `/contact?besoin=${subject}` : "/contact"}>Parlons de votre projet</Link><a className={styles.textLink} href="#expertises">Découvrir les possibilités</a></div>
  </div>{children}</div></div></section>
}
export function ContactSection({ title = "Quel sujet voulez-vous faire avancer ?", description = "Un équipement à trouver, un espace à aménager ou un outil à construire. Commençons par votre besoin.", subject }: {title?: string; description?: string; subject?: string}) {
  return <section className={styles.contactSection}><div className={`${styles.container} ${styles.contactGrid}`}><div><p className={styles.eyebrow}>Construisons la suite</p><h2>{title}</h2><p>{description}</p></div><div className={styles.contactActions}><Link href={subject ? `/contact?besoin=${subject}` : "/contact"} className={styles.lightButton}>Échanger avec Ekwip</Link><a href="mailto:contact@ekwip.ma">contact@ekwip.ma</a></div></div></section>
}
export function ProjectMethod() {
  return <section className={styles.section}><div className={styles.container}><div className={styles.sectionHeader}><p className={styles.eyebrow}>La méthode</p><h2>Un besoin clair.<br />Un périmètre concret.</h2><p>Chaque projet commence par les usages. Les livrables, les responsabilités et les étapes de validation se définissent avant la réalisation.</p></div><ol className={styles.steps}>{[
    ["Comprendre", "Vos équipes, vos outils et les contraintes du terrain."],
    ["Cadrer", "La solution, les livrables et les conditions de réalisation."],
    ["Réaliser", "Des étapes de validation dans les conditions de votre activité."],
    ["Transmettre", "La prise en main et les modalités de suivi convenues ensemble."],
  ].map(([title, text], i) => <li key={title}><span className={styles.number}>0{i + 1}</span><h3>{title}</h3><p>{text}</p></li>)}</ol></div></section>
}
export function Capabilities({items}: {items: {title:string; text:string; tags:string[]}[]}) {
  return <div className={styles.capabilities}>{items.map((item,i)=><article className={styles.capability} key={item.title}><span className={styles.number}>0{i+1}</span><h3>{item.title}</h3><p>{item.text}</p><ul className={styles.tags}>{item.tags.map(tag=><li key={tag}>{tag}</li>)}</ul></article>)}</div>
}
export function Scenarios({items}: {items: string[][]}) {
  return <div className={styles.scenarioList}>{items.map(([title,text])=><article className={styles.scenario} key={title}><h3>{title}</h3><p>{text}</p></article>)}</div>
}
export function Faq({items}: {items: string[][]}) {
  return <div className={styles.faq}>{items.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>
}
