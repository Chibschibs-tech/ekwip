import "server-only"
import { sql } from "../db"

/** Fiche technique et photos des fabricants, publiées depuis /admin/catalogue/fiches. */
export type TechnicalGroup = { name: string; items: [string, string][] }
export type PublishedSheet = { groups: TechnicalGroup[]; publishedAt: string }

/** Lue seulement par la page du produit : le catalogue en mémoire n’en a pas besoin. */
export async function readPublishedSheet(productId: string): Promise<PublishedSheet | null> {
  try {
    const [row] = await sql`SELECT sheet, published_at FROM product_sheets WHERE product_id = ${productId} AND sheet IS NOT NULL AND published_at IS NOT NULL`
    return row && Array.isArray(row.sheet) ? { groups: row.sheet, publishedAt: new Date(row.published_at).toISOString() } : null
  } catch {
    // Migration 011 absente ou base coupée : la page s’affiche sans fiche détaillée.
    console.warn("Ekwip: fiche technique indisponible")
    return null
  }
}

/** Une photo par identifiant, en grand ou en petit. Une photo seulement proposée n’est lue que par l’administration. */
export async function readPhoto(id: string, { small, proposed = false }: { small: boolean; proposed?: boolean }): Promise<Buffer | null> {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) return null
  // Passage par base64 : les deux pilotes de base ne traitent pas les octets de la même façon.
  const [row] = small
    ? await sql<{ data: string }>`SELECT encode(small, 'base64') AS data FROM product_images WHERE id = ${id}::uuid AND (published OR ${proposed})`
    : await sql<{ data: string }>`SELECT encode(data, 'base64') AS data FROM product_images WHERE id = ${id}::uuid AND (published OR ${proposed})`
  return row ? Buffer.from(row.data, "base64") : null
}
