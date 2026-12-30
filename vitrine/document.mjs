import {measuring} from '../lib/mesure';
import {label} from './navigation.mjs';
import {view,foot,navigation} from './views.mjs';
import {pages} from './services.mjs';
import {shopLink} from './elements.mjs';
const meta={
 accueil:['Ekwip | Transformation digitale et logiciels métier au Maroc','Conseil en transformation digitale, logiciels de gestion sur mesure, automatisation, commerce en ligne et ingénierie du marketing digital à Casablanca.'],
 marketing:['Ingénierie du marketing digital et achat média au Maroc','Du catalogue aux ventes livrées : Ekwip structure vos campagnes Google Ads et Meta Ads, connecte le CRM et mesure la performance par produit.'],
 rento:['Rento | Location informatique professionnelle au Maroc','Louez ordinateurs, smartphones et imprimantes au Maroc. Comparez achat et location et confiez la maintenance et le renouvellement de votre parc à Ekwip.'],
 erp:['ERP et CRM au Maroc : conseil, intégration et migration',pages.erp[1]],
 sap:['Conseil SAP au Maroc : cadrage, paramétrage et déploiement','Ekwip pilote vos projets SAP : étude des processus, paramétrage des flux, recette métier, migration des données et accompagnement au démarrage.'],
 salesforce:['Conseil et intégration Salesforce au Maroc','Ekwip déploie Salesforce pour vos équipes commerciales : qualification, automatisation des relances, intégration du CRM et tableaux de bord.'],
 migration:['Migration de données ERP, CRM et Oracle au Maroc',pages.migration[1]],
 expertises:['Conseil, développement et ingénierie digitale au Maroc','Explorez les six métiers d’Ekwip pour transformer vos processus, vos outils de gestion et votre système de vente digitale.'],
 cas:['Cas d’usage : logiciels métier et vente digitale','Explorez quatre exemples de missions : qualification des demandes, portail métier, reprise de données et suivi des ventes.'],
 methode:['Comment Ekwip pilote vos projets digitaux','De l’atelier métier à la mise en service, découvrez comment nous cadrons, réalisons, testons et déployons votre solution.'],
 equipements:['Achat et location de matériel informatique au Maroc','Équipez vos collaborateurs avec du matériel sur devis ou choisissez la location avec maintenance et renouvellement via Rento.'],
 equipe:['À propos d’Ekwip, conseil et ingénierie à Casablanca','Découvrez notre approche du conseil, de la conception de solutions métier et de l’accompagnement des entreprises au Maroc.'],
 contact:['Parler de votre projet à Ekwip','Contactez Ekwip à Casablanca pour un projet de transformation digitale, un besoin d’équipement ou une demande de location Rento.'],
 mentions:['Mentions légales','Coordonnées de l’éditeur du site ekwip.ma, hébergement et conditions de présentation des offres.'],
 privacy:['Politique de confidentialité','Utilisation des informations de contact et fonctionnement de votre liste de besoins sur le site Ekwip.'],
 conditions:['Conditions de commande','Prix, livraison, règlement et confirmation des commandes passées dans la boutique en ligne Ekwip.']
};

export function pageDetails(id) {
 const [title,description]=meta[id] || [label(id)+' au Maroc',pages[id][1]];
 return {title:title+(id==='accueil'?'':' · Ekwip'),description};
}

// All templates are first-party editorial content. Form values never enter this HTML.
export function markup(id) {
 return `<a class="skip" href="#main">Aller au contenu</a>
<header><div class="wrap bar">
<a href="/" class="brand" aria-label="Ekwip, accueil"><img src="/images/logo-ekwip.webp" width="115" height="36" alt="Ekwip"></a>
<nav aria-label="Navigation principale" id="nav">${navigation(id)}</nav><div class="bar-actions"><a class="btn secondary headCta" href="/contact"><span>Parler de mon projet</span><span>Mon projet</span></a>${shopLink()}<button id="hamb" aria-label="Menu" aria-controls="nav" aria-expanded="false"><i></i><i></i></button></div></div></header>
<main id="main" tabindex="-1">${view(id)}</main>
<footer><div class="wrap"><div class="foot"><div><a href="/" class="brand" aria-label="Ekwip, accueil"><img src="/images/logo-ekwip.webp" width="115" height="36" alt="Ekwip"></a><p>Conseil et ingénierie digitale<br>Casablanca, Maroc</p></div>
${foot()}
<div><b>Contact</b><a href="mailto:contact@ekwip.ma">contact@ekwip.ma</a><a href="tel:+212660703622">06 60 70 36 22</a><a href="/contact">Parler de mon projet</a><a href="https://wa.me/212660703622">WhatsApp</a></div></div>
<div class="footline"><span>© ${new Date().getFullYear()} EKWIP SAS</span><a href="/mentions-legales">Mentions légales</a><a href="/politique-confidentialite">Confidentialité</a>${measuring?'<button type="button" data-cookies>Mes cookies</button>':''}<a href="/ma-liste-besoins">Ma liste de besoins</a></div></div></footer>`;
}
