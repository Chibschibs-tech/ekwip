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

Les tests de `tests/base.test.ts` créent des commandes : ils ne se lancent que si `TEST_DATABASE_URL` vise une base locale. Ceux de `tests/fournisseurs-base.test.ts` travaillent dans un schéma à part, supprimé à la fin.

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
| `lib/auth/`, `lib/http.ts`, `proxy.ts` | Sessions, contrôle des accès |
| `scripts/` | Scripts SQL et outils |

## Règles à respecter

- Une route interne se place sous `app/api/admin` et s’enveloppe dans `adminRoute`. Un test échoue sinon.
- Un prix ne vient jamais du navigateur. `lib/cart.ts` relit la base, `lib/commerce.ts` porte la TVA et les frais de livraison.
- Une colonne interne (coût, fournisseur, stock) ne sort pas de `lib/admin`. Le catalogue public nomme ses colonnes une par une.
- Une évolution de la base est un nouveau script SQL, sans effet s’il est relancé, ajouté à la liste de `scripts/migrate.mts`.
- Aucun accès ni document tarifaire dans le dépôt.
