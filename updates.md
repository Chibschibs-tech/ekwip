# Ekwip : état du site au 27 décembre 2026

**Publié le 27 décembre 2026 : la nouvelle boutique et le bouton « Boutique » du menu.** Avec elles, ce dont la boutique dépend : panier, commande, liste de besoins, marques, espace client, administration, conditions de commande et mentions légales.

**Pas encore publié, sur la branche `agent/ekwip-next`** : la nouvelle page de location et son nom, la section Boutique de l’accueil. La page `/rento` en ligne garde son contenu d’avant.

Aucune variable et aucun script SQL n’ont été appliqués en production. La boutique a été essayée sans les migrations 008 à 011.

## Reste à faire

Dans cet ordre.

1. **Dépôt et accès.** Passer le dépôt en privé, puis renouveler le mot de passe Neon et la clé Resend. Mettre à jour `DATABASE_URL` et `RESEND_API_KEY` dans Vercel et redéployer aussitôt : entre les deux, la boutique et les formulaires ne répondent plus.
2. **Variables Vercel**, en Production et en Preview. Lancer `pnpm admin:password` sur un poste et copier les trois valeurs affichées.

   | Variable | Sans elle |
   | --- | --- |
   | `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` | `/admin` reste fermé |
   | `SESSION_SECRET` (32 caractères au moins) | `/admin` et l’espace client restent fermés |
   | `DATABASE_URL` | Pas de catalogue, pas d’enregistrement des demandes |
   | `RESEND_API_KEY` | Demandes enregistrées sans e-mail, espace client indisponible |
   | `NEXT_PUBLIC_SITE_URL` (facultatif) | `https://ekwip.ma` par défaut |
   | `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_META_PIXEL_ID` | Aucun outil de mesure, aucune question sur les cookies |
   | `NEXT_PUBLIC_CNDP_RECEPISSE` | Le numéro de déclaration n’apparaît pas dans la politique de confidentialité |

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
   Appliquer ensuite, dans l’ordre, `009-caracteristiques`, `010-offres-fournisseurs` et `011-fiches`. `pnpm db:migrate` enchaîne les quatre. Sans la 009, les filtres fonctionnent mais la fiche produit de l’administration ne propose pas les nouveaux champs. Sans les 010 et 011, seuls les deux nouveaux écrans sont indisponibles.
5. **Prévisualisation** : se connecter à `/admin`, ouvrir une fiche produit, envoyer un contact et une petite commande, puis les retrouver dans l’administration. La prévisualisation écrit dans la base que désigne sa variable `DATABASE_URL` : supprimer ou annuler ces essais.
6. Soumettre `https://ekwip.ma/sitemap.xml` dans la Search Console.

## Ce qui a changé

**Sécurité**
- Next passe de 16.0.7 à 16.5.3 : l’ancienne version cumule de nombreuses failles publiées. Les quatre critiques visent les serveurs Windows, l’optimisation d’images de Next et `use cache`, que le site en ligne n’utilise pas ; des failles de déni de service concernent l’App Router, qu’il utilise.
- L’administration ouvrait une session à tout visiteur et aucune des 28 routes d’API ne contrôlait l’accès. Chaque page et chaque route interne exige maintenant une session vérifiée sur le serveur (12 heures, cookie inaccessible au JavaScript).
- Chaque visiteur de la boutique téléchargeait le catalogue avec le coût d’achat et la référence fournisseur. Le catalogue public nomme ses colonnes une par une ; un test bloque le retour de ces données.
- Les prix, la TVA, les frais de livraison et les totaux sont relus en base. Si le prix a changé entre l’affichage et l’envoi, rien n’est enregistré et le nouveau total s’affiche.
- Formulaires : contrôle de l’origine, taille limitée, validation, champ piège, limite par adresse IP. Les routes de diagnostic ont disparu.

**Espace client.** L’ancien portail acceptait n’importe quelle adresse et montrait des données fictives. Le client reçoit un lien par e-mail, valable 20 minutes et une seule fois, qui ouvre une session de 3 jours sur ses seules commandes et demandes. Il peut commander à nouveau. Une adresse inconnue reçoit la même réponse à l’écran, sans e-mail.

**Mot de passe oublié.** `/admin/login/oubli` envoie un lien à l’adresse `ADMIN_EMAIL`, et à elle seule. Il est valable 30 minutes et ne sert qu’une fois ; la réponse à l’écran est la même pour une autre adresse. Le nouveau mot de passe est gardé, haché, dans la table `admin_users` du script 001 : aucune migration, aucun redéploiement. Les sessions ouvertes sont fermées et un e-mail confirme le changement. Modifier `ADMIN_PASSWORD_HASH` dans l’hébergement reprend toujours la main : c’est l’accès de secours.

**Administration.** Tableau de bord, demandes, commandes, clients, produits, catégories, marques, attributs et bannières lisent et écrivent la vraie base, sur ordinateur et sur téléphone. Les demandes Contact, Rento et devis se suivent dans `/admin/demandes`. Modification groupée, import et export Excel. Les écrans sans données réelles (stocks, analyses, réglages) sont retirés.

**Boutique.** Pages rendues par le serveur, adresse canonique propre à chaque fiche, recherche, filtres, marques, panier, commande et liste de besoins revus d’abord pour le téléphone. Les désignations coupées par l’import sont remises en forme à l’affichage, sans modifier la base. Une modification dans l’administration est publiée aussitôt.

**Vitrine.** Direction artistique et positionnement inchangés. Un bouton « Boutique », en dernier dans le menu, mène à la boutique ; « Parler de mon projet » passe en bouton clair. `shop.ekwip.ma` renvoie vers `/boutique` dès que le domaine est ajouté au projet Vercel. Images adaptées au téléphone, simulateur Rento corrigé (son dernier champ passait sous « Réinitialiser »), mentions légales complétées, page `/conditions-de-commande`.

**Accueil de la boutique.** `/boutique` présente la boutique : grand slider, familles, marques et quelques produits par famille. Une recherche, un filtre ou `?voir=tout` affiche la liste. La recherche tient dans l’en-tête, sur toutes les pages de la boutique.
- Slider : `/admin/content/banners`, avec aperçu. Une slide montre une offre (image, texte, lien, date de fin) ou un produit, dont la photo, le prix et la remise viennent du catalogue. Six au plus ; en dessous de trois, les slides d’origine de `lib/catalogue/storefront.ts` complètent, sans aucune offre inventée. Un produit retiré de la vente quitte le slider.
- Règles suivies (Baymard, « Homepage carousel ») : défilement automatique sur ordinateur seulement, en pause au survol, arrêté dès qu’un visiteur choisit une slide ; titres de toutes les slides visibles ; texte jamais incrusté dans l’image ; contenu repris ailleurs dans la page.
- Rangées de produits : promotions et sélection s’il y en a, puis les trois premières familles dans l’ordre de l’administration, une marque après l’autre. Rien n’est présenté comme « meilleure vente », faute de données.

**Rento dans la boutique.** Les produits qui peuvent se louer portent « Aussi en location Rento » dans les listes. La fiche et le panier proposent « Demander un loyer », qui ouvre le formulaire Contact avec les produits et les quantités. Un filtre les réunit (`/boutique?location=1`), et `/rento` y renvoie. Aucun loyer n’est affiché.

**Filtres.** Chaque catégorie propose ses caractéristiques (processeur, mémoire, stockage, écran…), lues dans les désignations par `lib/catalogue/specs.ts`. Plusieurs valeurs par caractéristique, nombres à jour, filtres actifs à retirer un par un. Une valeur saisie dans l’administration l’emporte ; une désignation contradictoire reste sans valeur. Une liste filtrée n’est pas indexée. Dans Attributs, « Proposer comme filtre » masque ou ajoute un filtre.

**Mise à jour fournisseurs.** `/admin/catalogue/fournisseurs` compare les listes de prix Joutech (prioritaire) et Disway à la boutique, par référence constructeur. Rien ne change avant « Appliquer ». Écarts d’au moins 20 % (réglable), prix saisis à la main, doublons, absents et nouveautés attendent un accord. Chaque application est journalisée et la dernière peut être annulée ; un produit modifié depuis est laissé tel quel. Prix de vente = achat × coefficient, modifiable, avec exception par catégorie et arrondi facultatif. Un prix peut être verrouillé. Les fichiers sont lus dans le navigateur et ne sont pas conservés.

**Fiches des fabricants.** `/admin/catalogue/fiches` cherche les photos et les caractéristiques dans Open Icecat, par marque et référence. Rien n’est publié sans accord, les saisies manuelles sont conservées et les écarts avec la désignation sont signalés. La licence interdit d’utiliser ces contenus pour entraîner une IA ou produire des textes automatiquement ; `robots.txt` écarte ces robots des fiches dès que l’accès est configuré.

**Ordre des listes.** Dans l’ordre par défaut, les produits sans photo passent à la fin de leur catégorie. Les produits mis en avant restent en tête, et les tris par nom ou par prix ne changent pas (`photosFirst` dans `lib/catalogue/search.ts`).

**Photos trouvées chez les marques.** En haut de `/admin/catalogue/photos` : photos relevées sur le site de chaque marque, à la page de la référence, avec un lien pour vérifier. Après accord, le serveur les télécharge et les range avec leur adresse d’origine. La liste est dans `data/photos-marques.json` ; seuls les serveurs autorisés dans `lib/admin/photos/marques.ts` sont appelés. Au 29 décembre 2026 : 538 articles chez 25 marques (HP 95, Dell 83, Lenovo 69, Logitech 51, Epson 44, Samsung 39, TP-Link 26, Canon 25, ASUS 23, Eaton 21, Huawei 13, Lexar et Toshiba 8, Jabra et Kaspersky 7, UGREEN 6, Silicon Power 3, MSI et Team Group 2, AOC, APC, JBL, LG, Verbatim et Xiaomi 1). Une photo n’est retenue que si la page de la marque porte la même référence, ou le même modèle quand toute la gamme a le même boîtier.

Écartés, car la photo contredirait la fiche : Logitech 910-006866 (fiche : blanc ; marque : gris-bleu), Lenovo 4X40T84059 (fiche : sacoche ; marque : sac à dos), Dell CP5625G et E2220H-3Y (la fiche nomme un autre modèle que la référence), Kaspersky KL10428BAFS (fiche : Standard ; référence : Plus), Epson V12H731P01, Canon MF461dw et 2425i (version voisine), Dell P2425H (écran montré sans son pied).

Pas encore trouvés : 75 HP (le site d’assistance de HP a refusé la suite des consultations ; les adresses des pages sont connues), commutateurs Aruba (retirés de la boutique HPE), Port Designs (le site refuse l’accès depuis notre serveur), Kaspersky Small Office Security (seule une icône est publiée), toners Canon C-EXV, une partie des UGREEN, ASUS S413 et R465/R565, Microsoft, Eyeplay, Leader, Hybrok, Spirit of Gamer et quelques anciens modèles.

**Photos en lot.** `/admin/catalogue/photos` range les photos téléchargées chez la marque d’après la référence du nom de fichier ou de dossier. Provenance obligatoire, quatre photos par article. Demande la migration 011.

**Code.** 131 erreurs de types ramenées à zéro et contrôle rétabli dans le build. Suppression du code sans usage, du blog fictif et des anciens documents d’état ; l’historique Git les conserve. Commandes et organisation : `README.md`.

## Référencement et demandes, branche `agent/seo-marketing`

Pas encore publié. Chiffres : Ubersuggest, Maroc, décembre 2026, recherches par mois.

- **Constat** : Google affiche 19 pages d’ekwip.ma, dont aucune page de catégorie ni de produit, sur 781 adresses dans le plan du site. Aucun lien d’un autre site vers ekwip.ma n’est connu d’Ubersuggest.
- **13 pages de gamme**, `/boutique/gamme/…` : HP EliteBook (3 600), Lenovo ThinkPad (2 900), tablette Samsung (2 900), disque dur externe (1 600), Dell Latitude (1 300), etc. Règles et textes dans `lib/catalogue/gammes.ts`. Une page disparaît d’elle-même sous trois produits. Beaucoup de recherches sur EliteBook, ThinkPad et Latitude visent des modèles d’occasion : les titres disent « modèles neufs ».
- **Catégories** : titres avec les mots cherchés (« prix … Maroc »), conseils d’achat, prix du plus bas au plus haut calculés chaque fois depuis le catalogue (`lib/catalogue/guides.ts`).
- **`/devis-informatique`** : page d’arrivée pour les annonces, avec un formulaire court. La demande arrive dans Administration > Demandes, sujet « Achat de matériel ».
- **Origine des demandes** : campagne, site précédent et première page sont enregistrés avec chaque demande et chaque commande, visibles dans l’administration, dans l’e-mail à l’équipe et dans un tableau « D’où viennent les demandes ». Les clics WhatsApp et téléphone sont comptés sans identifier le visiteur. Deux tables, `lead_sources` et `contact_clicks`, se créent à la première demande et au premier clic.
- **Mesure et publicité** : Google Analytics et Meta restent éteints sans identifiant, puis sans accord du visiteur. Règles suivies : délibération CNDP D-939-2025 du 28 novembre 2025. Avant de les allumer : déclaration simplifiée à la CNDP, et autorisation pour le transfert de données hors du Maroc.
- **Données pour Google** : frais de livraison ajoutés aux produits. La disponibilité n’est toujours pas annoncée : le stock enregistré est une valeur par défaut. Les prix viennent d’une liste de décembre 2025 ; Google les affichera tels quels.
- **Pas de flux produits** : le Maroc ne figure pas parmi les pays de Google Merchant Center. Meta n’accepte que « en stock » ou « épuisé », ce que nous ne savons pas encore dire honnêtement. À reprendre quand le stock sera vérifié chaque jour.

## Choix à confirmer

- **Stock.** Tous les produits importés ont un stock de 10 par défaut. Le site n’affiche donc plus de quantité et accepte une commande supérieure ; « Nous confirmons la disponibilité et le délai » la remplace. Un stock à zéro bloque la commande.
- **Livraison.** 50 DH, offerte dès 1 000 DH HT : règle reprise de l’ancien code, dans `lib/commerce.ts`.
- **Promesses retirées**, faute de source : délais de livraison, garanties, retrait sur place, carte à la livraison. Règlements proposés : à la livraison ou par virement.
- **Produits proposés en location** : règle de `lib/catalogue/rento.ts`, à partir du nom du produit et du prix. Ordinateurs et stations, téléphones et tablettes, écrans, imprimantes, à partir de 1 000 DH HT : 365 des 723 produits du fichier importé. Consommables, accessoires, réseau, serveurs, onduleurs, téléviseurs et vidéoprojecteurs n’en font pas partie. Le seuil et les familles sont des hypothèses.
- **Loyers** : la base contient cinq produits `rent` avec un loyer mensuel, qui ressemblent à des données d’essai. Ils ne sont pas publiés.
- **Mise à jour fournisseurs** : un produit absent des listes peut passer « indisponible », c’est-à-dire visible sur devis seulement. Un nouveau produit est créé en brouillon avec un stock de 10. Sans prix remisé, le prix de liste sert de prix d’achat. Quand Joutech n’indique pas de prix, celui de Disway est utilisé.
- **Photos et textes de Joutech et de Disway** : leurs sites interdisent de les reproduire sans accord écrit. Ils ne sont pas repris. Les photos viennent des sites des marques.
- **Classement** : Administration > Catégories > « Appliquer le classement » déplace 280 produits, crée 9 catégories, les range dans un ordre logique et complète ou corrige 62 marques (`data/classement.json`). Un produit déjà reclassé à la main ne bouge pas. « Annuler le classement » remet tout comme avant. Remplace les scripts 012.
- **Familles** : le bouton « Familles » de la boutique ouvre la liste complète, la famille affichée reste visible dans la bande. Les titres de six catégories reprennent les mots cherchés (« PC portable au Maroc », « Data show et vidéoprojecteur au Maroc »).
- **Noms des produits** : `data/noms.json` donne un nom clair aux 723 produits importés, sans modifier la base ni les adresses. Un nom saisi dans l’administration est prioritaire. Mots choisis d’après les recherches au Maroc (Ubersuggest, décembre 2026) : « PC portable » 4 400 par mois contre 880 pour « ordinateur portable », « data show » 2 900 contre 320 pour « vidéoprojecteur ».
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

- Photos : aucun des 723 produits du fichier importé n’en a. Ouvrir un compte Open Icecat gratuit et ajouter `ICECAT_USERNAME`, `ICECAT_API_TOKEN` et `ICECAT_CONTENT_TOKEN` dans Vercel. Essai sur 60 références : une photo pour 25, soit environ 300 produits (de 215 à 390). Logitech, Samsung, Huawei, Microsoft et la plupart des Dell n’y sont pas accessibles.
- Premier fichier réel de chaque fournisseur à contrôler, surtout les colonnes de Disway.
- Doublons à fusionner : EK-BTQ-0194/0708, 0200/0719, 0203/0212, 0631/0657, 0377/0378.
- E-mail au client quand le statut de sa commande change.
- `.github/workflows/vercel-monitor.yml` demande le cache pnpm avant d’installer pnpm et échoue sans doute toutes les 15 minutes. Laissé tel quel : le corriger ou le supprimer.
- Sans la migration 008, l’usage unique du lien de l’espace client est contrôlé par instance seulement.

## Repères

- Search Console : `public/googleaf2a8adf7af60445.html` prouve à Google que le site est à Ekwip (compte chihab@ekwip.ma). Ne pas le supprimer.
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
