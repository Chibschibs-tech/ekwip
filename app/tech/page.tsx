import { CorporatePage, Hero, ContactSection, ProjectMethod, Capabilities, Scenarios, Faq, styles } from "@/components/corporate/site"
import { generateMetadata } from "@/lib/seo"
export const metadata = generateMetadata({ title: "Ekwip Tech — Applications métier, e-commerce et automatisation", description: "CRM, applications métier, e-commerce, intégrations et IA documentaire. Des solutions digitales cadrées autour de vos opérations et de vos utilisateurs.", url: "/tech" })
export default function TechPage() {
  return <CorporatePage>
    <Hero eyebrow="Ekwip Tech · Solutions digitales" title={<>Des outils pour<br />votre façon<br />de travailler.</>} description="Suivre vos opérations, servir vos clients, connecter vos applications. Nous cadrons et développons des solutions digitales à partir de vos besoins métier." subject="tech"><aside className={styles.servicePanel}><p className={styles.eyebrow}>Du processus à l’outil</p><ol><li><span>01</span>Comprendre les usages</li><li><span>02</span>Relier les informations</li><li><span>03</span>Construire les interfaces</li><li><span>04</span>Valider en conditions réelles</li></ol></aside></Hero>
    <section id="expertises" className={styles.section}><div className={styles.container}><div className={styles.sectionHeader}><p className={styles.eyebrow}>Ce que nous construisons</p><h2>Des solutions reliées<br />à votre activité.</h2><p>Le choix des outils vient après la compréhension du besoin, des utilisateurs et des données à exploiter.</p></div><Capabilities items={[
      {title:"Applications métier & CRM",text:"Devis, relances, commandes, portails et tableaux de bord. Structurez les étapes de votre activité et donnez à chaque équipe les informations dont elle a besoin.",tags:["Suivi commercial","Workflows","Portails métier"]},
      {title:"Commerce en ligne",text:"Catalogue, parcours d’achat et opérations commerciales. Une expérience adaptée à vos clients et reliée à vos processus internes, avec une mesure des résultats définie dès le cadrage.",tags:["B2B & B2C","Catalogue & commandes","Mesure & optimisation"]},
      {title:"Intégrations & automatisation",text:"Faites circuler les informations entre vos applications. Nous définissons les règles de synchronisation, les validations humaines et le traitement des exceptions.",tags:["CRM & ERP","Documents","Synchronisation"]},
      {title:"IA & recherche documentaire",text:"Retrouver une information, exploiter des documents ou assister une tâche. Nous étudions la pertinence de l’IA, les accès aux données et les contrôles à conserver avant de construire un pilote.",tags:["Recherche sourcée","Extraction documentaire","Pilotes évaluables"]},
    ]} /></div></section>
    <section className={`${styles.section} ${styles.tinted}`}><div className={`${styles.container} ${styles.split}`}><div><p className={styles.eyebrow}>Le premier périmètre</p><h2>Commencer par un sujet<br />qui peut se vérifier.</h2><p>Un processus précis, des utilisateurs identifiés et un objectif explicite. Le premier lot sert à valider la solution dans votre environnement avant de l’étendre.</p></div><Scenarios items={[
      ["Centraliser le suivi des devis","Réunir demandes, propositions et relances dans un parcours lisible par les équipes."],
      ["Relier le site marchand aux opérations","Organiser la circulation des commandes et des informations vers vos outils internes."],
      ["Exploiter une base documentaire","Rechercher les informations autorisées et conserver les sources nécessaires à leur vérification."],
    ]} /></div></section>
    <ProjectMethod />
    <section className={`${styles.section} ${styles.tinted}`}><div className={styles.container}><div className={styles.sectionHeader}><p className={styles.eyebrow}>Avant de démarrer</p><h2>Prévoir aussi la suite.</h2></div><Faq items={[
      ["Comment définissons-nous le périmètre ?","Le cadrage décrit les utilisateurs, les processus, les données, les intégrations et les livrables. Les critères de validation et les responsabilités sont précisés dans la proposition."],
      ["Peut-on conserver les outils existants ?","Nous examinons leurs possibilités d’intégration et leurs contraintes avant de proposer une évolution. Le projet peut porter sur un seul flux ou une interface complémentaire."],
      ["Qu’en est-il des accès et des données ?","Les rôles, les droits d’accès et les données nécessaires au projet sont définis dès le cadrage. Les usages d’IA font l’objet d’une évaluation spécifique et de validations adaptées."],
      ["Que se passe-t-il après la mise en service ?","Hébergement, documentation, prise en main, maintenance et évolutions font partie des modalités à convenir. Leur périmètre est explicite dans la proposition."],
    ]} /></div></section>
    <ContactSection title="Quel processus voulez-vous améliorer ?" description="Présentez-nous votre activité, les outils utilisés et ce qui vous ralentit aujourd’hui." subject="tech" />
  </CorporatePage>
}
