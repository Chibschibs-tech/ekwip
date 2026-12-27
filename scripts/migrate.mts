/**
 * Applique les scripts SQL manquants, dans l’ordre : pnpm db:migrate
 * Avec --seed, ajoute aussi les données de démonstration (base locale uniquement).
 *
 * Sur une base qui contient déjà le catalogue, les scripts 001 à 007 sont considérés comme appliqués :
 * les rejouer réécrirait les noms et les adresses des catégories.
 */
import { readFile } from "node:fs/promises"
import postgres from "postgres"

const STRUCTURE = ["001-create-schema", "001b-create-clients-table", "003-add-order-type-migration",
  "005-create-blog-posts-table", "006-update-banners-table", "007-families-categories-migration"]
const SINCE = ["008-images-et-limites", "009-caracteristiques", "010-offres-fournisseurs", "011-fiches"]

const address = process.env.DATABASE_URL
if (!address) throw new Error("DATABASE_URL n’est pas définie")
const url = new URL(address)
url.searchParams.delete("channel_binding")
const local = ["localhost", "127.0.0.1"].includes(url.hostname)
const seed = process.argv.includes("--seed")
if (seed && !local) throw new Error("--seed est réservé à une base locale")

const sql = postgres(url.toString(), { max: 1, onnotice: () => {} })
try {
  const [{ exists: hasCatalogue }] = await sql`SELECT to_regclass('public.products') IS NOT NULL AS exists`
  await sql`CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(100) PRIMARY KEY, applied_at TIMESTAMPTZ DEFAULT now())`
  const done = new Set((await sql`SELECT name FROM schema_migrations`).map(row => row.name))

  if (hasCatalogue && done.size === 0) {
    for (const name of STRUCTURE) await sql`INSERT INTO schema_migrations (name) VALUES (${name}) ON CONFLICT DO NOTHING`
    STRUCTURE.forEach(name => done.add(name))
    console.log("Base existante : scripts 001 à 007 déjà en place.")
  }
  for (const name of [...STRUCTURE, ...SINCE]) {
    if (done.has(name)) continue
    const script = await readFile(new URL(`./${name}.sql`, import.meta.url), "utf8")
    await sql.begin(async tx => {
      await tx.unsafe(script)
      await tx`INSERT INTO schema_migrations (name) VALUES (${name})`
    })
    console.log("Appliqué :", name)
  }
  if (seed) {
    await sql.unsafe(await readFile(new URL("./002-seed-data.sql", import.meta.url), "utf8"))
    // Ces produits datent d’avant la migration 009 : elle met leurs caractéristiques au format commun.
    await sql.unsafe(await readFile(new URL("./009-caracteristiques.sql", import.meta.url), "utf8"))
    console.log("Données de démonstration ajoutées.")
  }
  console.log("Base à jour.")
} finally {
  await sql.end()
}
