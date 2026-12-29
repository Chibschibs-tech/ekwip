import { test } from "node:test"
import assert from "node:assert/strict"
import { contact, quote, type Demande } from "../lib/demandes"
import { accessMessage, messages, notify, resetMessage } from "../lib/mail"
import { sameSite } from "../lib/origin"
import { handleSubmission, submit } from "../lib/submissions"

const person = { name: "Test Ekwip", email: "  TEST@example.com ", company: "Exemple" }
const payload = { ...person, topic: "rento", message: "Parc : 12 ordinateurs\n<script>test</script>",
  token: "2f1f851b-c162-446b-8ce1-31fcc21ecb43" }
const items = [{ productId: "demo", productName: "Ordinateur", quantity: 12, sku: "IT-12" }]
const d = contact.parse(payload)
const ref = "EK-TEST"

test("Location : deux destinataires, réponses et signatures, texte et HTML", () => {
  const { notification, receipt } = messages(d, ref)
  assert.equal(notification.to, "sales@ekwip.ma")
  assert.equal(notification.replyTo, "test@example.com")
  assert.equal(receipt.replyTo, notification.to)
  assert.equal(receipt.to, notification.replyTo)
  assert.match(notification.html, /&lt;script&gt;/)
  assert.match(notification.text, /12 ordinateurs/)
  assert.doesNotMatch(receipt.html + receipt.text, /script|ordinateurs|Test Ekwip/)
  for (const msg of [notification, receipt]) {
    assert.doesNotMatch(msg.html, /<script>/)
    assert.equal(msg.from, "Ekwip <contact@ekwip.ma>")
    assert.match(msg.subject, /[Ll]ocation.*EK-TEST/)
    for (const content of [msg.text, msg.html]) {
      assert.match(content, /\+212 6 60 70 36 22/)
      assert.match(content, /sales@ekwip.ma/)
      assert.match(content, /Rahal El Meskini/)
      assert.doesNotMatch(content, /resend.dev|XX XX/)
    }
  }
})

test("Devis : noms réels du panier et anciens champs, références et quantités", () => {
  const basket = quote.parse({ ...person, items })
  const legacy = quote.parse({ customerName: person.name, customerEmail: person.email, customerCompany: person.company, items })
  assert.deepEqual(basket, legacy)
  assert.match(messages(basket, ref).notification.text, /12 × Ordinateur · IT-12/)
  assert.equal(quote.safeParse({ ...person, items: [] }).success, false)
  assert.equal(quote.safeParse({ ...person, items: [{...items[0], quantity: -2}] }).success, false)
})

test("Commande : l’accusé reprend les montants du catalogue, sans promesse ni texte libre", () => {
  const order: Demande = {
    name: "Test Ekwip", email: "test@example.com", company: "Exemple", phone: "0612345678", title: "Commande boutique", topic: "commande",
    items: [{ productId: "p1", productName: "Ordinateur", sku: "IT-12", quantity: 2, unitPrice: 5232.3 }], total: 12557.52,
    message: "Livraison : 12 rue des Tests\nNote du client : <b>appeler avant</b>",
  }
  const { notification, receipt } = messages(order, "ORD-2026-0001")
  assert.match(receipt.text, /ne confirme ni le paiement ni l’expédition/)
  assert.match(receipt.text, /2 × Ordinateur · IT-12 · 5\u00a0232,30\u00a0DH HT l’unité/)
  assert.match(receipt.text, /12\u00a0557,52\u00a0DH/)
  assert.doesNotMatch(receipt.html + receipt.text, /rue des Tests|appeler avant/)
  assert.match(notification.html, /&lt;b&gt;appeler avant/)
})

test("Lien client : adressé au seul titulaire, avec une adresse du site", () => {
  const mail = accessMessage("client@example.com", "https://ekwip.ma/portail-client/acces?jeton=abc.def", 20)
  assert.equal(mail.to, "client@example.com")
  assert.match(mail.text, /jeton=abc\.def/)
  assert.match(mail.html, /href="https:\/\/ekwip\.ma\/portail-client\/acces\?jeton=abc\.def"/)
})

test("Mot de passe oublié : adressé au seul compte, avec un lien nommé", () => {
  const link = "https://ekwip.ma/admin/login/nouveau?jeton=" + "a".repeat(120) + "." + "b".repeat(43)
  const mail = resetMessage("admin@example.com", link, 30)
  assert.equal(mail.to, "admin@example.com")
  assert.ok(mail.text.includes(link))
  assert.ok(mail.html.includes(`href="${link}">Choisir mon nouveau mot de passe</a>`))
  assert.match(mail.text, /30 minutes/)
})

test("Devis : les prix et les noms envoyés par le navigateur sont remplacés", async () => {
  let stored: Demande | undefined
  const forged = { ...person, items: [{ ...items[0], unitPrice: 1, subtotal: 1, productName: "Nom falsifié" }] }
  const result = await submit("quote", forged, async d => { stored = d; return "saved" }, async () => "accepted",
    async list => { assert.ok(!("unitPrice" in list[0])); return [{ ...list[0], productName: "Ordinateur", unitPrice: 9000 }] })
  assert.equal(result.status, 201)
  assert.equal(stored?.items[0].productName, "Ordinateur")
  assert.equal(stored?.total, 108000)
})

test("L’adresse et le sujet sont contrôlés avant toute écriture", async () => {
  for (const fields of [{ email: "test@localhost" }, { email: "a@test.ma\nb@test.ma" },
    { topic: "inconnu" }, { website: "robot" }, {message:"  "}, {name:""}]) {
    const result = await submit("contact", { ...payload, ...fields }, async () => assert.fail())
    assert.equal(result.status, 400)
  }
})

test("Un refus 401, une réponse sans identifiant ou un délai dépassé interdisent le reçu", async () => {
  for (const outcome of ["401", "no-id", "timeout"]) {
    let calls = 0
    const status = await notify(d, ref, async () => {
      calls++
      if (outcome === "timeout") throw new Error()
      return outcome === "401" ? { error: { statusCode: 401 } } : {}
    })
    assert.equal(calls, 1)
    assert.equal(status, "unavailable")
  }
})

test("Pas de double notification lorsque seul l’accusé échoue", async () => {
  const keys: string[] = []
  const status = await notify(d, ref, async (_, key) => {
    keys.push(key)
    return keys.length === 1 ? { data: { id: "team" } } : { error: { statusCode: 429 } }
  })
  assert.equal(status, "team-only")
  assert.deepEqual(keys, [ref + "/notification", ref + "/receipt"])
  assert.equal(await notify(d, ref, async () => ({ data: { id: "ok" } })), "accepted")
})

test("Sauvegarde avant l’envoi ; référence stable en cas de nouvelle tentative", async () => {
  const persisted = new Set<string>()
  let calls = 0
  const run = () => submit("contact", payload, async (_, id) => {
    if (persisted.has(id)) return "duplicate"
    persisted.add(id)
    return "saved"
  }, async (_, id) => {
    assert.ok(persisted.has(id))
    calls++
    return "unavailable"
  })
  const first = await run(), retry = await run()
  assert.equal(first.status, 201)
  assert.equal(first.body.mail, "unavailable")
  assert.equal(retry.body.id, first.body.id)
  assert.equal(calls, 1)
  assert.doesNotMatch(JSON.stringify(first.body), /example.com|ordinateurs/)
})

test("Aucun envoi si la base refuse l’écriture ou si le quota est atteint", async () => {
  const fail = async () => assert.fail()
  assert.equal((await submit("contact", payload, async () => { throw new Error() }, fail)).status, 503)
  assert.equal((await submit("contact", payload, async () => "limited", fail)).status, 429)
})

test("Le point d’entrée refuse le JSON illisible et les adresses invalides", async () => {
  for (const body of ["{", JSON.stringify({ ...payload, email: "invalide" })]) {
    const req = new Request("https://ekwip.ma/api/contact", { method: "POST", body,
      headers: { "content-type": "application/json", origin: "https://ekwip.ma" } })
    assert.equal((await handleSubmission(req, "contact")).status, 400)
  }
})

test("L’origine publique est comparée à l’hôte demandé, derrière le proxy Next", () => {
  const request = (origin: string) => new Request("http://localhost:3000/api/contact", {
    headers: { host: "ekwip.ma", origin },
  })
  assert.ok(sameSite(request("https://ekwip.ma")))
  assert.ok(!sameSite(request("https://example.com")))
  assert.ok(!sameSite(request("null")))
})
