# Ekwip : état du site au 25 décembre 2026

Branche `agent/ekwip-next`, à partir de `05eb970`. Rien n’a été appliqué en production : ni variable, ni script SQL, ni e-mail.

## Avant de fusionner

Dans cet ordre.

1. **Dépôt et accès.** L’historique Git contient toujours l’ancien accès à la base et la grille tarifaire fournisseur ; les retirer de la branche ne les efface pas. Passer le dépôt en privé avant de pousser cette branche, car ce fichier décrit les failles du site en ligne. Renouveler ensuite le mot de passe Neon. Mettre à jour `DATABASE_URL` dans Vercel et redéployer aussitôt : entre les deux, la boutique et les formulaires de l’ancien site ne répondent plus.
2. **Variables Vercel**, en Production et en Preview, avant la fusion. Lancer `pnpm admin:password` sur un poste et copier les trois valeurs affichées.

   | Variable | Sans elle |
   | --- | --- |
   | `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` | `/admin` reste fermé |
   | `SESSION_SECRET` (32 caractères au moins) | `/admin` et l’espace client restent fermés |
   | `DATABASE_URL` | Pas de catalogue, pas d’enregistrement des demandes |
   | `RESEND_API_KEY` | Demandes enregistrées sans e-mail, espace client indisponible |
   | `NEXT_PUBLIC_SITE_URL` (facultatif) | `https://ekwip.ma` par défaut |

3. **Vérifier la structure de la base** dans la console Neon. La requête ne modifie rien et ne doit renvoyer aucune ligne :

   ```sql
   SELECT t || '.' || c AS manquant FROM (VALUES
     ('clients','tax_id'), ('families','sort_order'), ('categories','family_id'), ('banners','is_mobile_enabled'),
     ('quote_requests','items'), ('order_items','sku'), ('products','compare_at_price'), ('attributes','is_filterable')
   ) AS attendu(t, c)
   WHERE NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = t AND column_name = c);
   ```

   Une ligne `clients` renvoie au script 001b et une ligne `banners` au 006. Une ligne `families` ou `categories` vient du 007 : n’en reprendre que la création de table et de colonnes. Ne pas rejouer 002 ni 007 sur une base qui contient le catalogue : 002 ajoute des données de démonstration, 007 réécrit les noms et les adresses des catégories.
4. **Appliquer la migration 008** : coller `scripts/008-images-et-limites.sql` dans la console Neon, ou `DATABASE_URL=… pnpm db:migrate`. Elle peut être relancée sans effet et reste compatible avec l’ancien site. Sans elle, le site fonctionne, mais les logos, visuels de catégorie et bannières envoyés depuis l’administration sont refusés, et la limitation des tentatives se fait par instance au lieu d’être partagée.
5. **Prévisualisation** : se connecter à `/admin`, ouvrir une fiche produit, envoyer un contact et une petite commande, puis les retrouver dans l’administration. La prévisualisation écrit dans la base que désigne sa variable `DATABASE_URL` : supprimer ou annuler ces essais.
6. Fusionner, puis soumettre `https://ekwip.ma/sitemap.xml` dans la Search Console.

## Ce qui a changé

**Sécurité**
- Next passe de 16.0.7 à 16.5.3 : l’ancienne version cumule de nombreuses failles publiées. Les quatre critiques visent les serveurs Windows, l’optimisation d’images de Next et `use cache`, que le site en ligne n’utilise pas ; des failles de déni de service concernent l’App Router, qu’il utilise.
- L’administration ouvrait une session à tout visiteur et aucune des 28 routes d’API ne contrôlait l’accès. Chaque page et chaque route interne exige maintenant une session vérifiée sur le serveur (12 heures, cookie inaccessible au JavaScript).
- Chaque visiteur de la boutique téléchargeait le catalogue avec le coût d’achat et la référence fournisseur. Le catalogue public nomme ses colonnes une par une ; un test bloque le retour de ces données.
- Les prix, la TVA, les frais de livraison et les totaux sont relus en base. Si le prix a changé entre l’affichage et l’envoi, rien n’est enregistré et le nouveau total s’affiche.
- Formulaires : contrôle de l’origine, taille limitée, validation, champ piège, limite par adresse IP. Les routes de diagnostic ont disparu.

**Espace client.** L’ancien portail acceptait n’importe quelle adresse et montrait des données fictives. Le client reçoit un lien par e-mail, valable 20 minutes et une seule fois, qui ouvre une session de 3 jours sur ses seules commandes et demandes. Il peut commander à nouveau. Une adresse inconnue reçoit la même réponse à l’écran, sans e-mail.

**Administration.** Tableau de bord, demandes, commandes, clients, produits, catégories, marques, attributs et bannières lisent et écrivent la vraie base, sur ordinateur et sur téléphone. Les demandes Contact, Rento et devis se suivent dans `/admin/demandes`. Modification groupée, import et export Excel. Les écrans sans données réelles (stocks, analyses, réglages) sont retirés.

**Boutique.** Pages rendues par le serveur, adresse canonique propre à chaque fiche, recherche, filtres, marques, panier, commande et liste de besoins revus d’abord pour le téléphone. Les désignations coupées par l’import sont remises en forme à l’affichage, sans modifier la base. Une modification dans l’administration est publiée aussitôt.

**Vitrine.** Direction artistique et positionnement inchangés. Un bouton « Boutique », en dernier dans le menu, mène à la boutique ; « Parler de mon projet » passe en bouton clair. Une section de l’accueil y mène aussi, avec un accès direct à quatre familles. `shop.ekwip.ma` renvoie vers `/boutique` dès que le domaine est ajouté au projet Vercel. Images adaptées au téléphone, simulateur Rento corrigé (son dernier champ passait sous « Réinitialiser ») et relié à une demande préremplie, mentions légales complétées, page `/conditions-de-commande`.

**Rento dans la boutique.** Les produits qui peuvent se louer portent « Aussi en location Rento » dans les listes. La fiche et le panier proposent « Demander un loyer », qui ouvre le formulaire Contact avec les produits et les quantités. Un filtre les réunit (`/boutique?location=1`), et `/rento` y renvoie. Aucun loyer n’est affiché.

**Page Rento (projet à valider).** La page explique avant de demander : cinq étapes, achat et location comparés, points écrits au contrat, vie du contrat, puis simulateur, liste de besoins et questions. Règle : un contrat par période ; changer de matériel, à l’échéance ou avant, passe par un nouveau contrat ; pas d’option d’achat. Références suivies : Fleet et Cleaq. Aucun loyer n’est annoncé.

**Code.** 131 erreurs de types ramenées à zéro et contrôle rétabli dans le build. Suppression du code sans usage, du blog fictif et des anciens documents d’état ; l’historique Git les conserve. Commandes et organisation : `README.md`.

## Choix à confirmer

- **Stock.** Tous les produits importés ont un stock de 10 par défaut. Le site n’affiche donc plus de quantité et accepte une commande supérieure ; « Nous confirmons la disponibilité et le délai » la remplace. Un stock à zéro bloque la commande.
- **Livraison.** 50 DH, offerte dès 1 000 DH HT : règle reprise de l’ancien code, dans `lib/commerce.ts`.
- **Promesses retirées**, faute de source : délais de livraison, garanties, retrait sur place, carte à la livraison. Règlements proposés : à la livraison ou par virement.
- **Produits proposés en location** : règle de `lib/catalogue/rento.ts`, à partir du nom du produit et du prix. Ordinateurs et stations, téléphones et tablettes, écrans, imprimantes, à partir de 1 000 DH HT : 365 des 723 produits du fichier importé. Consommables, accessoires, réseau, serveurs, onduleurs, téléviseurs et vidéoprojecteurs n’en font pas partie. Le seuil et les familles sont des hypothèses.
- **Loyers** : la base contient cinq produits `rent` avec un loyer mensuel, qui ressemblent à des données d’essai. Ils ne sont pas publiés.
- **Référence fournisseur** : utilisable dans la recherche, jamais affichée.
- **Blog** : articles et auteurs fictifs retirés, `/blog` renvoie vers `/expertises`.
- **Un seul compte d’administration**, défini par les variables Vercel. Changer `SESSION_SECRET` ferme toutes les sessions.
- **« Marques »** est au menu de la boutique, pas à celui de la vitrine.
- L’accusé de commande reprend les articles et le total.

## Questions ouvertes

- Conditions générales de vente : `/conditions-de-commande` décrit seulement le parcours du site. Quel est le texte officiel ?
- Délais, garanties, retrait à Casablanca, carte à la livraison : que peut-on annoncer ?
- Les prix importés du fichier Excel sont-ils bien HT ? Le site les traite comme tels.
- Peut-on publier la référence constructeur sur les fiches ? Elle aiderait la recherche et le référencement.
- Les logos de `public/images/clients-logo` peuvent-ils être publiés ? Ils ne sont pas utilisés.
- Un outil externe appelait-il les anciennes routes `/api/products`, `/api/customers` ou `/api/suppliers` ? Elles n’existent plus.
- Faut-il plusieurs comptes d’administration, avec des droits différents ?

## À prévoir

- Photos : aucun des 723 produits du fichier importé n’en a. La boutique affiche une icône de catégorie en attendant. L’ajout se fait produit par produit dans l’administration.
- Classement : au moins 11 accessoires se trouvent dans « Ordinateurs portables ». La modification groupée permet de les déplacer.
- E-mail au client quand le statut de sa commande change.
- `.github/workflows/vercel-monitor.yml` demande le cache pnpm avant d’installer pnpm et échoue sans doute toutes les 15 minutes. Laissé tel quel : le corriger ou le supprimer.
- Sans la migration 008, l’usage unique du lien de l’espace client est contrôlé par instance seulement.

## Repères

- Vitrine : les entrées publiées figurent dans `vitrine/navigation.mjs`. `/equipements` compare achat et location. Rento reste sur le site, sans autre domaine ; le menu de la vitrine mène aussi à la boutique. Ne pas réappliquer d’anciennes versions de l’accueil ou de Rento.
- Images et polices : les sources de `vitrine/assets` sont en base64 pour le transport texte. Next les restaure dans `public/vitrine` au démarrage ou à la compilation. Polices sous licence OFL.
- Commandes : le numéro suit `ORD-année-rang`. Un second envoi du même panier ne crée pas de doublon. Le reçu ne valide ni règlement ni livraison.

## Demandes et e-mails

- Contact, Rento et devis sont enregistrés dans `quote_requests` avant l’envoi de l’e-mail. Un échec d’envoi ne supprime pas la demande, qui reste visible dans l’administration. Pas de renvoi automatique.
- Expéditeur : contact@ekwip.ma. Équipe : sales@ekwip.ma, où « Répondre » vise le visiteur. Sur l’accusé client, « Répondre » vise sales@ekwip.ma. Vérifier que ces boîtes ou alias existent dans Workspace.
- `accepted` = deux identifiants renvoyés par le prestataire ; `team-only` = seul celui de la notification est connu ; `unavailable` = aucun envoi confirmé ; `already-recorded` = demande déjà enregistrée. Une adresse bien formée ne prouve pas son propriétaire.
- Sur une prévisualisation configurée, `EKWIP_MAIL_CHECK=1 node scripts/verify-mail.mjs` contrôle les colonnes et le simulateur de Resend. Une clé limitée à l’envoi peut ne pas permettre la lecture des domaines.
- Dans Resend, vérifier le domaine et ses enregistrements. Confirmer dans une boîte témoin le dossier de réception, la signature, « Répondre » et les en-têtes SPF, DKIM et DMARC. Les essais simulés ne valident pas la distribution.

## Recette

`pnpm check` puis `pnpm build`. Avec une base locale, `TEST_DATABASE_URL` ajoute les essais de commande. Vérifié en local sur le build de production, avec une base PostgreSQL locale et un service d’e-mail simulé : accès refusés sans session, connexion, contact, Rento, devis, commande, prix modifié, espace client, administration, à 390 et 1440 px. Restent à vérifier sur Vercel : les en-têtes, le cache partagé, la base Neon et la distribution des e-mails. Safari n’a pas été essayé.
