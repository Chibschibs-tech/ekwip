# Ekwip — 20 décembre 2026

- Installation de la vitrine validée. Les entrées publiées figurent dans `vitrine/navigation.mjs`. Les pages reçoivent leurs métadonnées et leur HTML dès la génération. Les fiches ERP, données, SAP et Salesforce sont accessibles depuis les expertises.
- `/equipements` compare achat et location. `/boutique`, ses catégories et fiches, le panier, la liste de besoins et le portail gardent leurs routes. Les anciens liens catalogue et tech sont redirigés. Le lien connect ouvre le contact audiovisuel.
- Rento reste sur le site, sans redirection vers un autre domaine. Simulations HT indicatives, demande préremplie et démonstration du parc. Les demandes Rento conservent les familles et les quantités sélectionnées.
- Les fichiers sources de `vitrine/assets` sont encodés en base64 pour le transport texte. Next les restaure dans `public/vitrine` au démarrage du développement ou à la compilation. Les visiteurs reçoivent les fichiers binaires WebP et WOFF, avec les polices sous licence OFL.
- Recette : installation depuis le verrou pnpm, build Next de production et vérification des réponses HTML, ressources, liens, métadonnées, sitemap, redirections et 404. Le contrôle global tsc signale des erreurs dans les fichiers hors de cette modification.

Ne pas appliquer par-dessus la nouvelle vitrine les anciennes versions de l’accueil ou de Rento des propositions précédentes.

## Demandes et e-mails

- Contact, Rento et devis : enregistrement dans `quote_requests` (statut pending, préfixe du sujet dans le message). Pas de lecture publique de ce registre. Rechercher la référence dans la base côté exploitation. Un échec de notification ne supprime pas la ligne ; le suivi des demandes en attente est manuel. Pas de renvoi automatique.
- Boutique : le passage de commande collecte l’adresse du client et notifie après l’écriture des articles. Le reçu ne valide ni règlement ni livraison.
- Expéditeur : contact@ekwip.ma. Équipe : sales@ekwip.ma ; Répondre vise le visiteur. Sur l’accusé client, Répondre vise sales@ekwip.ma. Vérifier que ces boîtes ou alias existent dans Workspace.
- `accepted` = deux identifiants renvoyés par le prestataire ; `team-only` = seul celui de la notification est connu ; `unavailable` = aucun envoi confirmé ; `already-recorded` = demande déjà enregistrée. La validité syntaxique d’une adresse ne prouve pas sa propriété.
- Recette hors ligne : `node --import tsx --test tests/mail.test.ts`. Sur un environnement de prévisualisation doté de la configuration du projet, `EKWIP_MAIL_CHECK=1 node scripts/verify-mail.mjs` contrôle les colonnes et le simulateur de Resend. Une clé limitée à l’envoi peut ne pas permettre la lecture des domaines. Aucun test n’est lancé par le build standard.
- Avant ouverture : vérifier le domaine et ses enregistrements dans Resend, renseigner RESEND_API_KEY dans Vercel et redéployer. Confirmer dans une boîte témoin le dossier de réception, la signature, Répondre et les en-têtes SPF/DKIM/DMARC. Les tests simulés ne valident pas la distribution.

## Correctif de sécurité — 25 décembre 2026

- Administration : session vérifiée par le serveur (`lib/auth`, `proxy.ts`, `lib/admin-guard.ts`). Tout `/admin` et toute l’API sont fermés par défaut ; les accès publics sont listés dans `proxy.ts`.
- Catalogue public : produits actifs seulement, sans prix d’achat. Commande : montants recalculés depuis la base (`lib/shop-order.ts`), statut et règlement fixés par le serveur.
- Routes de diagnostic, tarif fournisseur et identifiants de base retirés. Next passe à 16.5.3. L’unique verrou est `pnpm-lock.yaml`.
- Avant la mise en ligne : lancer `pnpm admin:password`, puis ajouter ADMIN_EMAIL, ADMIN_PASSWORD_HASH et SESSION_SECRET dans Vercel (Production et Preview). Sans elles, l’administration reste fermée et le site public fonctionne.
- Les informations retirées restent dans l’historique git : renouveler le mot de passe Neon et passer le dépôt en privé.
