import { randomBytes, scrypt, timingSafeEqual } from "node:crypto"

// Format : scrypt.<log2 N>.<r>.<p>.<sel>.<empreinte>, en base64url.
// Pas de « $ » : les fichiers .env l’interprètent comme une variable.
const COST = { log2N: 15, r: 8, p: 1 }
const LENGTH = 32

function derive(password: string, salt: Buffer, log2N: number, r: number, p: number, length: number) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, length, { N: 2 ** log2N, r, p, maxmem: 256 * 2 ** log2N * r },
      (error, key) => (error ? reject(error) : resolve(key))))
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await derive(password, salt, COST.log2N, COST.r, COST.p, LENGTH)
  return ["scrypt", COST.log2N, COST.r, COST.p, salt.toString("base64url"), key.toString("base64url")].join(".")
}

export function parseHash(stored: string) {
  const match = /^scrypt\.(1[4-9]|20)\.(\d{1,2})\.(\d)\.([\w-]{16,})\.([\w-]{40,})$/.exec(stored.trim())
  if (!match) return null
  return {
    log2N: Number(match[1]), r: Number(match[2]), p: Number(match[3]),
    salt: Buffer.from(match[4], "base64url"), key: Buffer.from(match[5], "base64url"),
  }
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parseHash(stored)
  if (!parsed) return false
  const { log2N, r, p, salt, key } = parsed
  return timingSafeEqual(await derive(password, salt, log2N, r, p, key.length), key)
}
