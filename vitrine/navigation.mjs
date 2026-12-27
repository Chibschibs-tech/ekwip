// Nom public de l’offre de location. La clé interne « rento » reste celle du code et des demandes déjà enregistrées.
export const rentalName='Ekwip Location';
export const paths={
 accueil:'/',expertises:'/expertises',conseil:'/transformation-digitale',dev:'/developpement-sur-mesure',
 erp:'/erp-crm-data',sap:'/erp-crm-data/sap',salesforce:'/erp-crm-data/salesforce',migration:'/erp-crm-data/migration-de-donnees',
 ia:'/automatisation-ia',commerce:'/commerce-digital',marketing:'/ingenierie-marketing-digital',cas:'/cas-d-usage',methode:'/methode',equipements:'/equipements',rento:'/location',equipe:'/a-propos',contact:'/contact',mentions:'/mentions-legales',privacy:'/politique-confidentialite',conditions:'/conditions-de-commande'
};
export function href(key){
 const [id,subject]=key.split('/');
 if(!paths[id])throw new Error(key);
 return paths[id]+(subject?'?sujet='+encodeURIComponent(subject):'')
}
export const areas=[
 ['conseil','Transformation digitale','Choisir les projets prioritaires et conduire le changement avec vos équipes.'],
 ['dev','Développement sur mesure','Créer des logiciels de gestion, des portails B2B et des applications métier.'],
 ['erp','ERP, CRM et données','Choisir, paramétrer et connecter vos outils de gestion. Piloter les migrations de données.'],
 ['ia','Automatisation et IA','Extraire les informations des documents et automatiser les tâches récurrentes.'],
 ['commerce','Commerce digital','Concevoir un catalogue et des parcours d’achat adaptés à vos produits.'],
 ['marketing','Ingénierie du marketing digital','Relier stratégie produit, achat média et suivi des ventes.']
];
export const special=[
 ['sap','Conseil SAP','Cadrage, paramétrage et accompagnement au démarrage.','cube'],
 ['salesforce','Intégration Salesforce','Déploiement du CRM et pilotage commercial.','cloud'],
 ['migration','Migration de données','Reprise, rapprochement et contrôle des données.','data']
];
export const all=[...areas,...special];
export const label=id=>all.find(a=>a[0]===id)?.[1]||({accueil:'Accueil',expertises:'Nos expertises',cas:'Cas d’usage',methode:'Notre méthode',equipe:'À propos',equipements:'Équipements',contact:'Contact',mentions:'Mentions légales',privacy:'Confidentialité',conditions:'Conditions de commande',rento:'Location'})[id];
