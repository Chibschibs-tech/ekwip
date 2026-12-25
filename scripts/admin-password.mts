/**
 * Prépare le compte d’administration : pnpm admin:password
 * Affiche les trois variables à copier dans Vercel. Rien n’est enregistré ni envoyé.
 */
import { randomBytes } from "node:crypto"
import { createInterface } from "node:readline"
import { hashPassword } from "../lib/auth/password"

const input = createInterface({ input: process.stdin })
const answers = input[Symbol.asyncIterator]()
async function ask(question: string) {
  process.stdout.write(question)
  return String((await answers.next()).value ?? "")
}
const email = (await ask("Adresse e-mail de l’administrateur : ")).trim().toLowerCase()
const typed = await ask("Mot de passe (12 caractères au minimum, vide pour en générer un) : ")
input.close()

if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Adresse e-mail non valide")
if (typed && typed.length < 12) throw new Error("Mot de passe trop court : 12 caractères au minimum")
const password = typed || randomBytes(15).toString("base64url")

if (!typed) console.log("\nMot de passe généré, à conserver dans votre gestionnaire :", password)
console.log("\nÀ ajouter dans Vercel › Settings › Environment Variables (Production et Preview) :\n")
console.log("ADMIN_EMAIL=" + email)
console.log("ADMIN_PASSWORD_HASH=" + await hashPassword(password))
console.log("SESSION_SECRET=" + randomBytes(32).toString("base64url"))
