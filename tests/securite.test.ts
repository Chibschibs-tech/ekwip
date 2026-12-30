import assert from "node:assert/strict"
import { readdirSync } from "node:fs"
import { join, relative } from "node:path"
import { after, before, test } from "node:test"
import { z } from "zod"
import { plausibleAdminToken } from "../lib/auth/account"
import { createResetToken, readAdminSession, readResetToken, signInAdmin } from "../lib/auth/admin"
import { createClientSession, createLinkToken, readClientSession, readLinkToken } from "../lib/auth/client"
import { hashPassword, verifyPassword } from "../lib/auth/password"
import { sign, verify } from "../lib/auth/token"
import { HttpError, readJson } from "../lib/http"

const root = join(import.meta.dirname, "..")
const saved = { ...process.env }
before(async () => {
  delete process.env.DATABASE_URL
  process.env.SESSION_SECRET = "secret-de-test-0123456789-abcdefghij"
  process.env.ADMIN_EMAIL = "admin@example.com"
  process.env.ADMIN_PASSWORD_HASH = await hashPassword("une phrase de passe")
})
after(() => { process.env = saved })

const routes = readdirSync(join(root, "app"), { recursive: true, encoding: "utf8" }).filter(path => path.endsWith("route.ts"))
  .map(path => relative("", path).replaceAll("\\", "/").replace(/\/route\.ts$/, ""))

test("Inventaire : seules ces routes sont publiques", () => {
  assert.deepEqual(routes.filter(route => !route.startsWith("api/admin/")).sort(), [
    "api/contact", "api/contact-coming-soon", "api/cron/prix", "api/flux/produits", "api/orders", "api/panier", "api/portail/lien", "api/portail/session", "api/quote-requests",
    "media/[kind]/[id]/[index]",
  ])
})

test("Chaque route d’administration refuse un appel anonyme ou falsifié", async () => {
  const admin = routes.filter(route => route.startsWith("api/admin/") && !["api/admin/session", "api/admin/password"].includes(route))
  assert.ok(admin.length >= 18)
  const forged = sign("client", { sub: "admin@example.com" }, 3600)
  for (const route of admin) {
    const handlers = await import(join(root, "app", route, "route.ts")) as Record<string, any>
    const methods = Object.keys(handlers).filter(name => /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)$/.test(name))
    assert.ok(methods.length, route)
    for (const method of methods) {
      assert.equal(handlers[method].protected, true, `${method} ${route} doit passer par adminRoute`)
      for (const cookie of ["", "ekwip_admin=abc.def", "ekwip_admin=" + forged]) {
        const request = new Request("http://localhost/" + route, { method, headers: { cookie } })
        const response = await handlers[method](request, { params: Promise.resolve({ id: "x" }) })
        assert.equal(response.status, 401, `${method} ${route}`)
        assert.equal(response.headers.get("cache-control"), "no-store")
      }
    }
  }
})

test("Une écriture d’administration depuis un autre site est refusée", async () => {
  const token = await signInAdmin("admin@example.com", "une phrase de passe")
  const { POST } = await import("../app/api/admin/products/route")
  const request = new Request("https://ekwip.ma/api/admin/products", { method: "POST", body: "{}",
    headers: { host: "ekwip.ma", origin: "https://exemple.com", cookie: "ekwip_admin=" + token, "content-type": "application/json" } })
  assert.equal((await POST(request, { params: Promise.resolve({}) })).status, 403)
})

test("Mot de passe : vérifié, non réversible, format strict", async () => {
  const hash = await hashPassword("correct")
  assert.doesNotMatch(hash, /correct|\$/)
  assert.ok(await verifyPassword("correct", hash))
  assert.ok(!await verifyPassword("Correct", hash))
  assert.ok(!await verifyPassword("correct", "correct"))
  assert.ok(!await verifyPassword("", ""))
})

test("Administration : connexion, mauvais identifiants, session rejouée après changement de mot de passe", async () => {
  assert.equal(await signInAdmin("admin@example.com", "mauvais"), null)
  assert.equal(await signInAdmin("autre@example.com", "une phrase de passe"), null)
  const token = await signInAdmin("ADMIN@example.com ", "une phrase de passe")
  assert.equal((await readAdminSession(token))?.email, "admin@example.com")
  const previous = process.env.ADMIN_PASSWORD_HASH
  process.env.ADMIN_PASSWORD_HASH = await hashPassword("un nouveau mot de passe")
  assert.equal(await readAdminSession(token), null)
  process.env.ADMIN_PASSWORD_HASH = previous
})

test("Sans configuration complète, l’accès reste fermé", async () => {
  const token = await signInAdmin("admin@example.com", "une phrase de passe")
  for (const [key, value] of [["SESSION_SECRET", ""], ["SESSION_SECRET", "trop-court"], ["ADMIN_EMAIL", ""], ["ADMIN_PASSWORD_HASH", ""], ["ADMIN_PASSWORD_HASH", "motdepasse"]]) {
    const previous = process.env[key]
    process.env[key] = value
    assert.equal(await readAdminSession(token), null, key)
    assert.equal(plausibleAdminToken(token), false, key)
    assert.equal(await signInAdmin("admin@example.com", "une phrase de passe"), null, key)
    process.env[key] = previous
  }
})

test("Jetons : signature, expiration et usage unique par type", () => {
  const token = sign("admin", { sub: "a" }, 60)!
  assert.equal(verify("admin", token)?.sub, "a")
  assert.equal(verify("admin", token.slice(0, -2) + "xx"), null)
  assert.equal(verify("admin", Buffer.from('{"sub":"b","exp":9999999999}').toString("base64url") + "." + token.split(".")[1]), null)
  assert.equal(verify("admin", sign("admin", {}, -1)), null)
  assert.equal(readClientSession(createLinkToken("a@example.com")), null)
  assert.equal(readLinkToken(createClientSession("a@example.com")), null)
  assert.equal(readClientSession(createClientSession("a@example.com")), "a@example.com")
})

test("Un corps trop gros est coupé pendant la lecture", async () => {
  const stream = new ReadableStream({ pull(controller) { controller.enqueue(new Uint8Array(1024)) } })
  const request = new Request("http://localhost/", { method: "POST", body: stream, headers: { "content-type": "application/json" }, duplex: "half" } as RequestInit)
  await assert.rejects(readJson(request, z.any(), 10_000), (error: unknown) => error instanceof HttpError && error.status === 413)
})

test("Mot de passe oublié : le lien n’ouvre pas de session et ne survit pas à un changement", async () => {
  const link = await createResetToken()
  assert.equal(await readResetToken(link), "admin@example.com")
  assert.equal(await readAdminSession(link), null)
  assert.equal(plausibleAdminToken(link), false)
  assert.equal(await readResetToken(await signInAdmin("admin@example.com", "une phrase de passe")), null)
  assert.equal(await readResetToken(createLinkToken("admin@example.com")), null)
  assert.equal(await readResetToken(sign("admin-reset", { sub: "admin@example.com" }, 60)), null)
  const previous = process.env.ADMIN_PASSWORD_HASH
  process.env.ADMIN_PASSWORD_HASH = await hashPassword("un nouveau mot de passe")
  assert.equal(await readResetToken(link), null)
  process.env.ADMIN_PASSWORD_HASH = previous
})
