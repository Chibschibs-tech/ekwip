import { CorporatePage, Hero, ContactSection, Capabilities, Scenarios, Faq, styles } from "@/components/corporate/site"
import { generateMetadata } from "@/lib/seo"
export const metadata = generateMetadata({ title: "Ekwip Connect — Intégration audiovisuelle professionnelle", description: "Visioconférence, sonorisation fixe, affichage professionnel et espaces de conférence. Des solutions audiovisuelles conçues autour de vos usages au Maroc.", url: "/connect" })
export default function ConnectPage() {
  return <CorporatePage>
    <Hero eyebrow="Ekwip Connect · Audiovisuel professionnel" title={<>Des espaces faits<br />pour se comprendre.</>} description="Se réunir, diffuser une information ou sonoriser un lieu. La solution se construit autour de l’espace, des utilisateurs et des conditions d’exploitation." subject="connect"><aside className={styles.servicePanel}><p className={styles.eyebrow}>L’usage avant l’équipement</p><ol><li><span>01</span>L’espace et son acoustique</li><li><span>02</span>Les personnes et leurs usages</li><li><span>03</span>Les équipements et leurs connexions</li><li><span>04</span>La simplicité d’exploitation</li></ol></aside></Hero>
    <section id="expertises" className={styles.section}><div className={styles.container}><div className={styles.sectionHeader}><p className={styles.eyebrow}>Nos domaines d’intervention</p><h2>Du son, de l’image.<br />Et un usage bien pensé.</h2></div><Capabilities items={[
      {title:"Réunion & visioconférence",text:"Audio, caméra et partage de contenu adaptés à la salle, au nombre de participants et aux habitudes de vos équipes.",tags:["Salles de réunion","Collaboration à distance","Présentation"]},
      {title:"Sonorisation fixe",text:"Une diffusion pensée pour les usages du lieu, la couverture recherchée et les zones à piloter : bureaux, commerces, restaurants et espaces d’accueil.",tags:["Couverture","Zonage","Intelligibilité"]},
      {title:"Affichage professionnel",text:"Des écrans et une organisation de la diffusion adaptés aux espaces et aux informations à transmettre. Le pilotage et les contraintes d’installation sont définis dans l’étude.",tags:["Accueil","Information","Signalétique"]},
      {title:"Conférence & formation",text:"Prise de parole, présentation et diffusion pour permettre aux intervenants et aux participants de se concentrer sur les échanges.",tags:["Microphonie","Diffusion","Gestion des sources"]},
    ]} /></div></section>
    <section className={`${styles.section} ${styles.tinted}`}><div className={`${styles.container} ${styles.split}`}><div><p className={styles.eyebrow}>Du besoin à l’exploitation</p><h2>Un projet qui se prépare<br />jusqu’à la prise en main.</h2><p>Les prestations de fourniture, d’intégration et d’accompagnement sont détaillées dans la proposition, avec le rôle de chaque intervenant.</p></div><Scenarios items={[
      ["Comprendre le lieu","Usages, dimensions, acoustique, réseau et contraintes de pose : les informations utiles sont réunies avant de choisir la solution."],
      ["Définir et intégrer","La proposition précise les équipements, leurs connexions et le périmètre des travaux et réglages."],
      ["Valider et transmettre","Essais en situation, prise en main et modalités de support sont convenus pour l’exploitation du système."],
    ]} /></div></section>
    <section className={styles.section}><div className={styles.container}><div className={styles.sectionHeader}><p className={styles.eyebrow}>Préparer votre demande</p><h2>Quelques informations<br />pour partir du bon pied.</h2><p>Le type d’espace, ses dimensions, le nombre d’utilisateurs, les équipements existants et l’usage recherché nous permettent de préciser le besoin. Vous pouvez commencer par une description simple.</p></div><Faq items={[
      ["Le choix d’une marque est-il nécessaire dès le départ ?","Le choix dépend d’abord des usages et des contraintes. Une préférence de marque ou un équipement déjà installé fait partie des informations à nous transmettre."],
      ["Peut-on travailler sur une installation existante ?","Nous étudions la configuration actuelle, les possibilités de réutilisation et les adaptations nécessaires avant de définir le périmètre de la proposition."],
    ]} /></div></section>
    <ContactSection title="Parlons de votre espace." description="Une salle de réunion, un lieu à sonoriser ou des informations à diffuser. Décrivez-nous l’usage que vous recherchez." subject="connect" />
  </CorporatePage>
}
