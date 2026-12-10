# Ekwip — suivi des modifications

## 10 décembre 2026 — reprise de l’enrichissement du site

- Accueil réécrit avec trois expertises : Équipements & Rento, Connect, Tech.
- Création des pages Connect et Tech, avec usages, méthode, périmètres et FAQ.
- Mise en page éditoriale : marque existante, fonds sobres, typographie et grilles responsives, sans animation masquant le contenu.
- Navigation desktop/mobile accessible, accès aux nouvelles pages et menu refermable au clavier.
- Rento réécrit ; demandes dirigées vers le contact avec le sujet prérempli. Reprend l’intention de la PR #3 sans la fusionner.
- Contact : suppression du faux succès par temporisation ; endpoint validé côté serveur et confirmation uniquement après acceptation par le prestataire email. Erreur explicite si la configuration ou l’envoi échoue.
- Création de pages d’information légale et confidentialité à partir des coordonnées connues, sans inventer d’identifiants de société.
- Suppression de l’écran de chargement global des attributs : le contenu public et la navigation sont désormais rendus dès la réponse HTML.
- Logos limités à la sélection déjà publiée, sans ajout automatique de clients issus de la base.
- Correction des titres SEO dupliqués, du sitemap statique et de l’accès aux ressources Next publiques dans robots.txt.
- Vocabulaire de demande de devis harmonisé dans les principaux points d’ajout au catalogue.
- Aucune nouvelle référence client, métrique, certification ou relation partenaire revendiquée.

### Points hors de cette livraison

- Audit de sécurité complet du portail et des API ; le code existant contient une authentification de démonstration à traiter séparément avant toute utilisation avec des données clients réelles.
- Nettoyage des données catalogue, source du stock et métadonnées produit/catégorie individuelles.
- Données sociales et légales complémentaires de l’éditeur à faire confirmer ; cette livraison ne constitue pas une revue juridique.
- Test de réception d’un vrai message non effectué automatiquement pour éviter un envoi commercial non demandé.
