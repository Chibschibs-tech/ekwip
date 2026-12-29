import "server-only"
import { pgCode, sql, UNDEFINED_TABLE } from "../db"

/**
 * Mot de passe d’administration choisi par le lien « oublié », dans la table admin_users du script 001.
 * L’identifiant de la ligne désigne le compte de l’environnement qu’elle remplace : toute autre ligne est ignorée.
 */
export async function replacedHash(key: string): Promise<string | null> {
  if (!process.env.DATABASE_URL) return null
  try {
    const [row] = await sql<{ password_hash: string }>`SELECT password_hash FROM admin_users WHERE id = ${key} AND is_active`
    return row?.password_hash ?? null
  } catch (error) {
    if (pgCode(error) === UNDEFINED_TABLE) return null
    // Une base injoignable ne doit pas rouvrir l’accès avec un ancien mot de passe.
    throw error
  }
}

export async function replaceHash(key: string, email: string, hash: string) {
  await sql`
    INSERT INTO admin_users (id, name, email, password_hash, role, is_active)
    VALUES (${key}, 'Administration', ${email}, ${hash}, 'admin', true)
    ON CONFLICT (email) DO UPDATE SET
      id = EXCLUDED.id, password_hash = EXCLUDED.password_hash, role = 'admin', is_active = true, updated_at = now()`
}
