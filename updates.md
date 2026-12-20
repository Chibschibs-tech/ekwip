# Ekwip — 20 décembre 2026

- Installation de la vitrine validée. Les entrées publiées figurent dans `vitrine/navigation.mjs`. Les pages reçoivent leurs métadonnées et leur HTML dès la génération. Les fiches ERP, données, SAP et Salesforce sont accessibles depuis les expertises.
- `/equipements` compare achat et location. `/boutique`, ses catégories et fiches, le panier, la liste de besoins et le portail gardent leurs routes. Les anciens liens catalogue et tech sont redirigés. Le lien connect ouvre le contact audiovisuel.
- Rento reste sur le site, sans redirection vers un autre domaine. Simulations HT indicatives, demande préremplie et démonstration du parc. La messagerie de l’utilisateur assure l’envoi après relecture ; l’interface ne prétend pas enregistrer un devis.
- Les fichiers sources de `vitrine/assets` sont encodés en base64 pour le transport texte. Next les restaure dans `public/vitrine` au démarrage du développement ou à la compilation. Les visiteurs reçoivent les fichiers binaires WebP et WOFF, avec les polices sous licence OFL.
- Recette : installation depuis le verrou pnpm, build Next de production et vérification des réponses HTML, ressources, liens, métadonnées, sitemap, redirections et 404. Le contrôle global tsc signale des erreurs dans les fichiers hors de cette modification.

Ne pas appliquer par-dessus la nouvelle vitrine les anciennes versions de l’accueil ou de Rento des propositions précédentes.
