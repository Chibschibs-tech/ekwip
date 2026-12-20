import { crumbs, tag } from './elements.mjs';

function notice(title, sections) {
 return `<section class="soft"><div class="wrap">${crumbs(title)}<div class="section">${tag('Ekwip · Casablanca')}<h1>${title}</h1></div></div></section>
 <section class="wrap section notice">${sections.map(([heading,copy])=>`<h2>${heading}</h2><p>${copy}</p>`).join('')}</section>`;
}

const mail = '<a href="mailto:contact@ekwip.ma">contact@ekwip.ma</a>';
export const notices = {
 mentions: () => notice('Mentions légales', [
  ['Éditeur et contact', `Ekwip, 30 boulevard Rahal El Meskini, Casablanca, Maroc.<br>${mail} · <a href="tel:+212660703622">+212 6 60 70 36 22</a>`],
  ['Hébergement', 'Ce site est hébergé sur la plateforme <a href="https://vercel.com/legal">Vercel</a>.'],
  ['Offres et disponibilités', 'Le devis précise le matériel, les services, les prix, les modalités de règlement et les délais convenus. Les exemples du simulateur Rento ne constituent pas une offre commerciale.'],
  ['Contenus et marques', `Les marques et visuels appartiennent à leurs titulaires respectifs. Pour une précision ou une correction, écrivez à ${mail}.`],
  ['Informations personnelles', 'Consulter la <a href="/politique-confidentialite">politique de confidentialité</a>.']
 ]),
 privacy: () => notice('Politique de confidentialité', [
  ['Échanger avec Ekwip', 'Les demandes de contact et de location sont enregistrées par Ekwip sous une référence de suivi. Vos coordonnées et les informations communiquées permettent à Ekwip d’étudier votre demande, de vous répondre et d’assurer son suivi.'],
  ['Équipements et devis', 'La liste de besoins de la boutique utilise le stockage local de votre navigateur. Vous pouvez retirer les articles ou effacer les données locales du site. Lorsque vous demandez un devis en ligne, vos coordonnées et le détail de la demande sont transmis à Ekwip.'],
  ['Services utilisés', 'Vercel héberge ce site. Les demandes sont conservées dans notre base de données et Resend traite les notifications et les accusés de réception par e-mail. Si vous ouvrez WhatsApp ou votre messagerie, les conditions du service choisi s’appliquent également.'],
  ['Vos demandes', `Pour toute question concernant vos informations, leur rectification ou leur suppression, écrivez à ${mail} en précisant l’objet de la demande.`]
 ])
};
