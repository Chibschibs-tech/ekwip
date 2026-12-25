import "server-only"
import { neon } from "@neondatabase/serverless"

export type Row = Record<string, any>
type Query = <T = Row>(strings: TemplateStringsArray, ...values: unknown[]) => Promise<T[]>

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"])
let client: Promise<Query> | undefined

async function connect(): Promise<Query> {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error("DATABASE_URL n’est pas définie")

  if (LOCAL_HOSTS.has(new URL(url).hostname)) {
    const { default: postgres } = await import("postgres")
    const db = postgres(url, {
      max: 10,
      idle_timeout: 20,
      connect_timeout: 10,
      onnotice: () => {},
      types: {
        // Même comportement que Neon : une valeur jsonb déjà sérialisée n’est pas encodée une seconde fois.
        json: {
          to: 114, from: [114, 3802],
          serialize: (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value)),
          parse: (value: string) => JSON.parse(value),
        },
      },
    })
    return async <T,>(strings: TemplateStringsArray, ...values: unknown[]) =>
      [...(await db(strings, ...(values as any[])))] as T[]
  }

  const db = neon(url)
  return async <T,>(strings: TemplateStringsArray, ...values: unknown[]) =>
    (await db(strings, ...values)) as T[]
}

/**
 * Requête paramétrée, en local (postgres) comme en production (Neon).
 * Uniquement en gabarit étiqueté : les valeurs ne sont jamais concaténées au SQL.
 * Les fragments imbriqués et les requêtes en chaîne ne sont pas pris en charge par les deux pilotes.
 */
export const sql: Query = async (strings, ...values) => {
  client ??= connect()
  let run: Query
  try {
    run = await client
  } catch (error) {
    client = undefined
    throw error
  }
  return run(strings, ...values)
}

export function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`
}

/** Code d’erreur PostgreSQL, quel que soit le pilote. */
export function pgCode(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null)?.code
  return typeof code === "string" ? code : undefined
}
export const UNIQUE_VIOLATION = "23505"
export const FOREIGN_KEY_VIOLATION = "23503"
export const UNDEFINED_TABLE = "42P01"
export const VALUE_TOO_LONG = "22001"
