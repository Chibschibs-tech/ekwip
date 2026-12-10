import Image from "next/image"
import Link from "next/link"
import { Capabilities, Scenarios, Faq, ContactSection, styles } from "@/components/corporate/site"
export default function RentoPage() {
  return <div className={styles.site}>
    <section className={styles.hero}><div className={styles.container}><div className={styles.heroGrid}><div><p className={styles.eyebrow}>Rento · La location IT par Ekwip</p><h1>Votre équipe avance.<br />Son équipement aussi.</h1><p className={styles.lead}>Ordinateurs, smartphones, tablettes et périphériques : étudiez une solution de location adaptée à votre équipe et à votre budget.</p><div className={styles.actions}><Link href="/contact?besoin=rento" className={styles.primary}>Demander un devis de location</Link><a href="#expertises" className={styles.textLink}>Comprendre l’offre</a></div></div><div className={styles.heroPanel}><div className={styles.panelLabel}><span>Équipement professionnel</span><span>Location</span></div><Image src="/artifacts/daas_equipment_visual_v2.png" alt="Ordinateur portable, téléphone et tablette sur un bureau" width={1024} height={1024} priority /><ul className={styles.panelList}><li>Des configurations adaptées à vos usages</li><li>Des mensualités définies dans votre contrat</li><li>Des services et des options explicités</li></ul></div></div></div></section>
    <section id="expertises" className={styles.section}><div className={styles.container}><div className={styles.sectionHeader}><p className={styles.eyebrow}>Votre parc informatique</p><h2>Choisir l’usage.<br />Préparer la durée.</h2><p>Le nombre de postes, les configurations, la durée et les services associés sont étudiés ensemble pour construire votre proposition.</p></div><Capabilities items={[
      {title:"Équiper vos collaborateurs",text:"Des équipements sélectionnés selon les besoins de mobilité, de bureautique et de performance de vos équipes.",tags:["Ordinateurs","Smartphones & tablettes","Périphériques"]},
      {title:"Planifier votre budget",text:"Les mensualités, l’éventuel montant initial et les conditions d’évolution sont précisés dans la proposition. Le traitement comptable dépend de votre contrat et de votre situation.",tags:["Durée","Mensualités","Conditions explicites"]},
      {title:"Définir les services associés",text:"Maintenance, support et remplacement : les prestations incluses et les options sont détaillées dans votre contrat.",tags:["Maintenance","Support","Remplacement"]},
      {title:"Anticiper la suite",text:"Renouvellement, changement d’équipement ou restitution : les possibilités de fin de contrat et d’évolution du parc sont définies selon les conditions convenues.",tags:["Évolution du parc","Renouvellement","Restitution"]},
    ]} /></div></section>
    <section className={`${styles.section} ${styles.tinted}`}><div className={`${styles.container} ${styles.split}`}><div><p className={styles.eyebrow}>Comment démarrer</p><h2>Du besoin à la<br />proposition de location.</h2></div><Scenarios items={[
      ["Décrivez votre équipe","Nombre de collaborateurs, usages, équipements recherchés et calendrier : partagez les premières informations."],
      ["Étudions la configuration","Nous précisons les équipements, la durée et les services nécessaires pour préparer la proposition."],
      ["Validez les modalités","La mise à disposition, les prestations et les conditions d’évolution sont convenues avant la mise en œuvre."],
    ]} /></div></section>
    <section className={styles.section}><div className={styles.container}><div className={styles.sectionHeader}><p className={styles.eyebrow}>Questions pratiques</p><h2>Un contrat à votre mesure.</h2></div><Faq items={[
      ["Quels équipements peut-on demander ?","Décrivez les postes et les usages à couvrir. La disponibilité et les configurations proposées sont confirmées au moment de l’étude."],
      ["Quels services sont inclus ?","La proposition distingue les prestations incluses, les options et leurs conditions. Les modalités de support et de remplacement sont précisées dans le contrat."],
      ["Peut-on faire évoluer le nombre de postes ?","Les possibilités d’ajout, de remplacement ou de réduction sont étudiées selon les conditions du contrat. Elles ne sont pas présumées automatiques."],
    ]} /></div></section>
    <ContactSection title="De combien de postes avez-vous besoin ?" description="Présentez-nous votre équipe et les usages à couvrir. Nous préciserons ensemble la configuration et les modalités de location." subject="rento" />
  </div>
}
