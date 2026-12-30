# ekwip.ma

Site d’EKWIP SAS : vitrine de conseil et d’ingénierie digitale, boutique de matériel informatique, location Rento, espace client et administration.

`updates.md` décrit l’état du site, les choix en cours et les opérations à prévoir. Le tenir à jour à chaque modification.

## Démarrer

Node 22, pnpm 10 et Docker pour la base locale.

```bash
pnpm install
cp env.example .env.local        # puis compléter
pnpm db:start                    # PostgreSQL dans Docker
DATABASE_URL=postgresql://ekwip_dev:ekwip_dev_password@localhost:5432/ekwip_dev pnpm db:migrate --seed
pnpm admin:password              # compte d’administration, à copier dans .env.local
pnpm dev
```

## Commandes

| Commande | Rôle |
| --- | --- |
| `pnpm check` | Contrôle du code, des types et tests |
| `pnpm build` | Compilation de production, sans accès à la base |
| `pnpm db:migrate` | Applique les scripts SQL manquants à `DATABASE_URL` |
| `pnpm admin:password` | Prépare `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH` et `SESSION_SECRET` |

Les tests de `tests/base.test.ts`, de `tests/fournisseurs-base.test.ts` et une partie de `tests/fiches.test.ts` écrivent en base : ils ne se lancent que si `TEST_DATABASE_URL` vise une base locale. Aucun test n’appelle Icecat : `tests/faux-icecat.ts` le remplace.

Le classement des produits (`data/classement.json`) s’applique et s’annule depuis Administration > Catégories. Les noms affichés des produits importés sont dans `data/noms.json`.

Les pages de gamme et les conseils d’achat se modifient dans `lib/catalogue/gammes.ts` et `lib/catalogue/guides.ts`. Liens de campagne : `https://ekwip.ma/devis-informatique?utm_source=google&utm_medium=cpc&utm_campaign=nom-de-la-campagne`.

## Organisation

| Dossier | Contenu |
| --- | --- |
| `vitrine/` | Pages éditoriales, textes et navigation. Les images sources sont en base64 et restaurées dans `public/vitrine` par `next.config.mjs` |
| `app/(commerce)/` | Boutique, marques, panier, commande, liste de besoins, espace client |
| `app/admin/` | Administration |
| `app/api/` | Points d’entrée publics. Tout ce qui est interne se trouve sous `app/api/admin` |
| `lib/catalogue/` | Catalogue public, recherche et mise en forme des désignations |
| `lib/admin/` | Données et validation de l’administration |
| `lib/admin/suppliers/` | Mise à jour du catalogue par les listes de prix Joutech et Disway : lecture, comparaison, application, annulation |
| `lib/admin/fiches/` | Fiches et photos des fabricants (Open Icecat) : recherche, comparaison avec la désignation, publication |
| `lib/auth/`, `lib/http.ts`, `proxy.ts` | Sessions, contrôle des accès |
| `scripts/` | Scripts SQL et outils |

## Règles à respecter

- Une route interne se place sous `app/api/admin` et s’enveloppe dans `adminRoute`. Un test échoue sinon.
- Un prix ne vient jamais du navigateur. `lib/cart.ts` relit la base, `lib/commerce.ts` porte la TVA et les frais de livraison.
- Une colonne interne (coût, fournisseur, stock) ne sort pas de `lib/admin`. Le catalogue public nomme ses colonnes une par une.
- Une évolution de la base est un nouveau script SQL, sans effet s’il est relancé, ajouté à la liste de `scripts/migrate.mts`.
- Le contenu d’Open Icecat garde ses mentions sur la page produit (`components/shop/technical-sheet.tsx`) et ne sert ni à entraîner ni à alimenter un modèle d’IA : c’est une condition de la licence.
- Aucun accès ni document tarifaire dans le dépôt.
