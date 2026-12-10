import Image from "next/image"
import Link from "next/link"
import { CorporatePage, Hero, ContactSection, ProjectMethod, Scenarios, styles } from "@/components/corporate/site"
import { ClientLogoSlider } from "@/components/client-logo-slider"
import { generateMetadata, generateStructuredData } from "@/lib/seo"

export const metadata = generateMetadata({ title: "Équipements, audiovisuel et solutions digitales au Maroc", description: "Équipements informatiques, location avec Rento, intégration audiovisuelle et applications métier. Ekwip accompagne les entreprises au Maroc, depuis Casablanca.", url: "/" })

export default function HomePage() {
  return <CorporatePage>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(generateStructuredData("Organization", {})).replace(/</g, "\\u003c") }} />
    <Hero eyebrow="Ekwip · Technologie pour les entreprises · Casablanca" title={<>Équiper.<br />Connecter.<br />Développer.</>} description="Le matériel de vos équipes, les espaces où elles travaillent, les outils qui font tourner votre activité. Nous construisons avec vous des solutions adaptées au terrain.">
      <div className={styles.heroPanel}><div className={styles.panelLabel}><span>Du poste de travail</span><span>aux opérations</span></div><Image src="/artifacts/daas_equipment_visual_v2.png" alt="Ordinateur portable, téléphone et tablette sur un bureau" width={1024} height={1024} priority /><ul className={styles.panelList}><li><span>01</span>Équipements & location</li><li><span>02</span>Intégration audiovisuelle</li><li><span>03</span>Applications & automatisation</li></ul></div>
    </Hero>
    <section id="expertises" className={styles.section}><div className={styles.container}><div className={styles.sectionHeader}><p className={styles.eyebrow}>Nos domaines d’intervention</p><h2>Trois expertises.<br />Des besoins bien concrets.</h2><p>Un parc à équiper, une salle à aménager ou un processus à fiabiliser. Chaque besoin dispose de son accompagnement.</p></div><div className={styles.offerList}>{[
      {id:"01",label:"Équiper",title:"Équipements & Rento",text:"Ordinateurs, périphériques et infrastructure informatique pour vos équipes. Achetez les équipements adaptés à votre activité ou étudiez leur location avec Rento.",links:[{href:"/boutique",label:"Explorer les équipements"},{href:"/rento",label:"Découvrir la location"}]},
      {id:"02",label:"Connecter",title:"Ekwip Connect",text:"Visioconférence, sonorisation fixe et affichage professionnel. Des solutions pensées pour vos espaces, leurs utilisateurs et leur exploitation quotidienne.",links:[{href:"/connect",label:"Découvrir l’intégration audiovisuelle"}]},
      {id:"03",label:"Développer",title:"Ekwip Tech",text:"Applications métier, commerce en ligne, intégrations et automatisation. Des outils construits à partir de vos processus, pour mieux suivre et faire avancer vos opérations.",links:[{href:"/tech",label:"Découvrir les solutions digitales"}]},
    ].map(item=><article className={styles.offer} key={item.id}><span className={styles.number}>{item.id}</span><div><p className={styles.eyebrow}>{item.label}</p><h3>{item.title}</h3></div><div><p>{item.text}</p><div className={styles.inlineLinks}>{item.links.map(link=><Link key={link.href} href={link.href}>{link.label}</Link>)}</div></div></article>)}</div></div></section>
    <section className={`${styles.section} ${styles.tinted}`}><div className={`${styles.container} ${styles.split}`}><div><p className={styles.eyebrow}>Au contact du terrain</p><h2>Partir de ce qui doit<br />mieux fonctionner.</h2><p>La technologie prend son sens dans l’usage. Nous commençons par comprendre les personnes, les contraintes et les étapes de votre activité.</p></div><Scenarios items={[
      ["Une équipe à équiper","Définir les configurations utiles, préparer les besoins et choisir entre achat et location."],
      ["Un espace à rendre simple à utiliser","Réunir, présenter et échanger à distance avec un équipement pensé pour la salle."],
      ["Un processus à fiabiliser","Suivre les demandes, les devis et les commandes ; relier les outils et réduire les doubles saisies."],
    ]} /></div></section>
    <ProjectMethod />
    <section className={styles.trust}><div className={styles.container}><p className={styles.eyebrow}>Ils nous font confiance pour leurs équipements IT</p><ClientLogoSlider /></div></section>
    <section className={styles.section}><div className={`${styles.container} ${styles.split}`}><div><p className={styles.eyebrow}>À propos d’Ekwip</p><h2>Une entreprise marocaine.<br />Une approche opérationnelle.</h2></div><div className={styles.statement}><p>Basée à Casablanca, Ekwip accompagne les entreprises dans leurs projets d’équipement et de solutions professionnelles. Notre point de départ : comprendre comment vos équipes travaillent pour proposer une réponse utile, avec un périmètre clair.</p><div className={styles.inlineLinks} style={{marginTop:24}}><Link href="/contact">Rencontrons-nous</Link></div></div></div></section>
    <ContactSection />
  </CorporatePage>
}
