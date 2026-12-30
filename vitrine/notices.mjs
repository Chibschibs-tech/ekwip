import { crumbs, tag } from './elements.mjs';
import { GA_ID, META_ID, measuring } from '../lib/mesure';
import { FREE_SHIPPING_FROM, PAYMENT_METHODS, SHIPPING_FEE, VAT_RATE } from '../lib/commerce';

function notice(title, sections) {
 return `<section class="soft"><div class="wrap">${crumbs(title)}<div class="section">${tag('Ekwip · Casablanca')}<h1>${title}</h1></div></div></section>
 <section class="wrap section notice">${sections.map(([heading,copy])=>`<h2>${heading}</h2><p>${copy}</p>`).join('')}</section>`;
}

// Le numéro du récépissé CNDP s’affiche dès qu’il est dans les variables Vercel.
const receipt = (process.env.NEXT_PUBLIC_CNDP_RECEPISSE || '').replace(/[^\w /.-]/g, '').trim();
const cookies = () => measuring ? 'L’espace client s’ouvre avec un lien envoyé à votre adresse e-mail. Un cookie strictement nécessaire garde ensuite votre session ouverte.<br>Avec votre accord seulement, ' +
 [GA_ID && 'Google Analytics mesure l’audience du site', (GA_ID || META_ID) && [GA_ID && 'Google', META_ID && 'Meta'].filter(Boolean).join(' et ') + ' mesurent nos publicités et peuvent les adapter à vos visites'].filter(Boolean).join(', et ') +
 '. Ces sociétés reçoivent alors des informations techniques sur votre visite, traitées hors du Maroc. Nous ne leur envoyons ni votre nom, ni votre e-mail, ni votre téléphone. Votre choix et ces cookies sont gardés six mois au plus. <button type="button" class="link" data-cookies>Changer mon choix</button>' +
 (receipt ? '<br>Déclaration auprès de la CNDP : ' + receipt + '.' : '')
 : 'L’espace client s’ouvre avec un lien envoyé à votre adresse e-mail. Un cookie strictement nécessaire garde ensuite votre session ouverte. Ce site n’utilise pas de cookie publicitaire ni de mesure d’audience.';

const mail = '<a href="mailto:contact@ekwip.ma">contact@ekwip.ma</a>';
export const notices = {
 mentions: () => notice('Mentions légales', [
  ['Éditeur et contact', `EKWIP SAS, 30 boulevard Rahal El Meskini, étage 2, appartement 5, Casablanca, Maroc.<br>${mail} · <a href="tel:+212660703622">+212 6 60 70 36 22</a>`],
  ['Identification', 'ICE : 003557447000077<br>Registre de commerce : 643273<br>Identifiant fiscal : 66075538<br>Taxe professionnelle : 34211525'],
  ['Hébergement', 'Ce site est hébergé sur la plateforme <a href="https://vercel.com/legal">Vercel</a>.'],
  ['Offres et disponibilités', 'Le devis précise le matériel, les services, les prix, les modalités de règlement et les délais convenus. Les commandes de la boutique suivent les <a href="/conditions-de-commande">conditions de commande</a>. Les exemples du simulateur Rento ne constituent pas une offre commerciale.'],
  ['Contenus et marques', `Les marques et visuels appartiennent à leurs titulaires respectifs. Pour une précision ou une correction, écrivez à ${mail}.`],
  ['Informations personnelles', 'Consulter la <a href="/politique-confidentialite">politique de confidentialité</a>.']
 ]),
 privacy: () => notice('Politique de confidentialité', [
  ['Échanger avec Ekwip', 'Les demandes de contact et de location sont enregistrées par Ekwip sous une référence de suivi. Vos coordonnées et les informations communiquées permettent à Ekwip d’étudier votre demande, de vous répondre et d’assurer son suivi.'],
  ['Équipements, devis et commandes', 'Le panier et la liste de besoins de la boutique utilisent le stockage local de votre navigateur. Vous pouvez retirer les articles ou effacer les données locales du site. Lorsque vous demandez un devis ou passez une commande, vos coordonnées, les adresses de livraison et de facturation et le détail de la demande sont transmis à Ekwip.'],
  ['Espace client et cookies', cookies()],
  ['Origine de votre visite', 'Quand vous envoyez une demande ou une commande, nous enregistrons avec elle le site ou la campagne qui vous a amené et la première page consultée. Cette information reste dans votre navigateur jusqu’à la fermeture de l’onglet. Les clics sur WhatsApp et sur notre numéro de téléphone sont comptés, sans vous identifier.'],
  ['Protection contre les abus', 'Pour limiter les envois automatisés, le nombre de demandes par connexion est compté pendant quelques minutes à partir d’une empreinte de l’adresse IP. L’adresse elle-même n’est pas conservée dans ce compteur.'],
  ['Services utilisés', 'Vercel héberge ce site. Les demandes sont conservées dans notre base de données et Resend traite les notifications et les accusés de réception par e-mail. Si vous ouvrez WhatsApp ou votre messagerie, les conditions du service choisi s’appliquent également.'],
  ['Vos demandes', `Pour toute question concernant vos informations, leur rectification ou leur suppression, écrivez à ${mail} en précisant l’objet de la demande.`]
 ]),
 // Décrit le fonctionnement réel de la boutique. Ne remplace pas des conditions générales de vente rédigées par un conseil.
 conditions: () => notice('Conditions de commande', [
  ['Passer commande', 'La boutique enregistre votre commande et lui attribue un numéro. Ekwip vérifie ensuite la disponibilité des articles et le délai, puis vous confirme la commande par téléphone ou par e-mail. La commande devient ferme avec cette confirmation.'],
  ['Prix', `Les prix sont affichés en dirhams, hors taxes et toutes taxes comprises, avec une TVA de ${VAT_RATE} %. Le total enregistré est celui du récapitulatif que vous validez. Si un prix a changé depuis l’ajout au panier, le nouveau montant vous est présenté avant l’enregistrement.`],
  ['Livraison', `Pour une commande en ligne livrée au Maroc, la livraison coûte ${SHIPPING_FEE} DH. Elle est offerte à partir de ${FREE_SHIPPING_FROM.toLocaleString('fr-FR')} DH HT d’articles. Le délai est précisé dans la confirmation.`],
  ['Règlement', `Aucun paiement n’est demandé en ligne. Deux modes sont proposés : ${PAYMENT_METHODS.cash_on_delivery.label.toLowerCase()} ou ${PAYMENT_METHODS.bank_transfer.label.toLowerCase()}. Pour un virement, Ekwip vous transmet ses coordonnées bancaires avec la confirmation.`],
  ['Modifier ou annuler', 'Tant que la commande n’est pas confirmée, vous pouvez la modifier ou l’annuler en écrivant à <a href="mailto:sales@ekwip.ma">sales@ekwip.ma</a> avec son numéro.'],
  ['Achats sur devis et location', 'Un achat sur devis ou une location Rento suit les conditions écrites dans le devis ou le contrat correspondant.'],
  ['Questions', `Écrivez à ${mail} ou appelez le <a href="tel:+212660703622">+212 6 60 70 36 22</a>.`]
 ])
};
