import "server-only"
import { createHash } from "node:crypto"
import type { TechnicalGroup } from "../../catalogue/fiche"
import { publicImage } from "../../catalogue/store"
import { presentProduct } from "../../catalogue/names"
import { splitSupplierReference } from "../../catalogue/text"
import { sql, type Row } from "../../db"
import { HttpError } from "../../http"
import { compare, type Conflict } from "./designation"
import { IcecatError, missingVariables, requestImage, requestSheet, type Reason } from "./icecat"
import { NAMES, toAttributes, toTechnicalSheet, type Attributes } from "./mapping"
import { readSheet, type Sheet } from "./parse"
import { MAX_PHOTOS, preparePhoto, type Photo } from "./photos"
import { lookups } from "./references"

export type State = "new" | "absent" | "proposed" | "published" | "refused"
export type Absence = Reason | "no_reference" | "error"
/** Même ordre partout : PostgreSQL ne garde pas celui des clés. */
const ordered = (attributes: unknown) => Object.keys(NAMES).flatMap(key => {
  const value = (attributes as Attributes | null)?.[key]
  return value ? [{ key, value }] : []
})
export type Proposal = { attributes: Attributes; conflicts: Conflict[]; unread: string[]; groups: TechnicalGroup[]; category: string; missed?: number }

/** Adresse publique d’une photo de fabricant. Elle ne change jamais de contenu : son identifiant est unique. */
export const photoAddress = (id: string) => `/media/fiche/${id}/0`
const isOurs = (image: unknown) => typeof image === "string" && image.startsWith("/media/fiche/")
const asList = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [])
/** Photos ajoutées à la main. Les visuels provisoires de l’ancien site ne comptent pas. */
const byHand = (images: unknown) => asList(images).filter(image => !isOurs(image) && publicImage(image.slice(0, 500), "ok") !== null)

// ---- Lecture ----------------------------------------------------------------

export async function listSheets() {
  const [rows, photos] = await Promise.all([
    sql`SELECT p.id, p.name, p.sku, p.slug, p.description, p.status, p.category_id, c.name AS category, b.name AS brand,
        s.state, s.reason, s.source_title, s.brand AS found_brand, s.code AS found_code, s.checked_at, s.published_at,
        s.proposal->'attributes' AS attributes, s.proposal->'conflicts' AS conflicts,
        (SELECT COALESCE(sum(jsonb_array_length(g->'items')), 0)::int FROM jsonb_array_elements(COALESCE(s.proposal->'groups', '[]')) g) AS details
      FROM products p LEFT JOIN categories c ON c.id = p.category_id LEFT JOIN brands b ON b.id = p.brand_id
      LEFT JOIN product_sheets s ON s.product_id = p.id
      WHERE p.product_type = 'sale' AND p.status <> 'archived' ORDER BY c.sort_order, c.name, p.name, p.id`,
    sql`SELECT id, product_id, published FROM product_images WHERE source = 'icecat' ORDER BY position`,
  ])
  const images = new Map<string, Row[]>()
  for (const photo of photos) (images.get(photo.product_id) ?? images.set(photo.product_id, []).get(photo.product_id)!).push(photo)
  return {
    missing: missingVariables(),
    products: rows.map(row => {
      const own = images.get(row.id) ?? []
      const waiting = own.filter(photo => !photo.published)
      return {
        id: row.id as string, name: presentProduct({ sku: row.sku, name: row.name, description: row.description }).name, sku: row.sku as string, slug: row.slug as string, categoryId: (row.category_id ?? "") as string,
        category: (row.category ?? "Sans catégorie") as string, brand: (row.brand ?? null) as string | null,
        reference: splitSupplierReference(row.description).reference ?? null,
        state: (row.state ?? "new") as State, reason: (row.reason ?? null) as Absence | null,
        title: (row.source_title ?? null) as string | null, found: row.found_code ? `${row.found_brand} ${row.found_code}` : null,
        values: ordered(row.attributes).map(item => item.value), conflicts: (row.conflicts ?? []) as Conflict[], details: Number(row.details ?? 0),
        photos: (row.state === "proposed" ? waiting : own.filter(photo => photo.published)).map(photo => photo.id as string),
        online: row.published_at !== null && row.published_at !== undefined, checkedAt: row.checked_at as string | null,
      }
    }),
  }
}
export type SheetSummary = Awaited<ReturnType<typeof listSheets>>["products"][number]

async function find(id: string) {
  const [row] = await sql`
    SELECT p.id, p.name, p.sku, p.description, p.images, p.attributes, b.name AS brand, s.product_id AS known, s.state, s.reason, s.search_brand, s.search_code,
      s.brand AS found_brand, s.code AS found_code, s.source_id, s.source_title, s.proposal, s.applied, s.sheet, s.checked_at, s.published_at
    FROM products p LEFT JOIN brands b ON b.id = p.brand_id LEFT JOIN product_sheets s ON s.product_id = p.id WHERE p.id = ${id}`
  if (!row) throw new HttpError(404, "Produit introuvable.")
  return row
}

export async function readDetail(id: string) {
  const row = await find(id)
  const photos = await sql`SELECT id, published, width, height, source_url FROM product_images WHERE product_id = ${id} AND source = 'icecat' ORDER BY published, position`
  const current = (row.attributes ?? {}) as Attributes
  const applied = (row.applied ?? {}) as Attributes
  const proposal = row.proposal as Proposal | null
  return {
    id: row.id as string, name: presentProduct({ sku: row.sku, name: row.name, description: row.description }).name, sku: row.sku as string,
    designation: splitSupplierReference(row.description).text, reference: splitSupplierReference(row.description).reference ?? null,
    brand: (row.brand ?? null) as string | null, state: (row.state ?? "new") as State, reason: (row.reason ?? null) as Absence | null,
    search: { brand: (row.search_brand ?? "") as string, code: (row.search_code ?? "") as string },
    title: (row.source_title ?? null) as string | null, found: row.found_code ? `${row.found_brand} ${row.found_code}` : null, sourceId: (row.source_id ?? null) as string | null,
    online: Boolean(row.published_at), handPhotos: byHand(row.images).length,
    conflicts: proposal?.conflicts ?? [], unread: proposal?.unread ?? [], missed: proposal?.missed ?? 0, groups: proposal?.groups ?? [],
    attributes: ordered(proposal?.attributes).map(({ key, value }) => ({
      key, name: NAMES[key], value,
      // Valeur présente dans la fiche produit et que cet écran n’a pas écrite.
      byHand: current[key] && current[key] !== applied[key] ? current[key] : null,
    })),
    photos: photos.filter(photo => !photo.published || row.state === "published").map(photo => ({ id: photo.id as string, width: Number(photo.width), height: Number(photo.height) })),
  }
}
export type SheetDetail = Awaited<ReturnType<typeof readDetail>>

// ---- Recherche ----------------------------------------------------------------

type Target = { id: string; name: string; description: string | null; brand: string | null; search_brand: string | null; search_code: string | null; fingerprint: string | null; state: State | null; images: unknown }

const normal = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, "")
/** Garde la réponse seulement si elle parle bien de la marque demandée. */
const sameBrand = (sheet: Sheet, brand: string) => !sheet.brand || normal(sheet.brand).includes(normal(brand)) || normal(brand).includes(normal(sheet.brand))

async function lookUp(target: Target, signal: AbortSignal) {
  const tries = lookups(target, { brand: target.search_brand ?? undefined, code: target.search_code ?? undefined })
  if (!tries.length) return { found: false as const, reason: "no_reference" as Absence }
  const order: Absence[] = ["missing", "unreleased", "restricted", "paid"]
  let reason: Absence = "missing"
  for (const attempt of tries) {
    const answer = await requestSheet(attempt, signal)
    if (answer.found) {
      const sheet = readSheet(answer.data)
      if (sheet && sameBrand(sheet, attempt.brand)) return { found: true as const, sheet, attempt }
    } else if (order.indexOf(answer.reason) > order.indexOf(reason)) reason = answer.reason
  }
  return { found: false as const, reason }
}

async function downloadPhotos(sheet: Sheet, signal: AbortSignal) {
  const photos: (Photo & { sourceId: string; url: string; updated: string | null })[] = []
  let missed = 0
  for (const image of sheet.images.slice(0, MAX_PHOTOS + 2)) {
    if (photos.length >= MAX_PHOTOS) break
    const before = photos.length
    for (const address of [image.address, image.fallback]) {
      if (!address) continue
      const photo = await requestImage(address, signal).then(preparePhoto).catch(error => {
        if (signal.aborted || (error instanceof IcecatError && error.fatal)) throw error
        return null
      })
      if (!photo) continue
      // L’adresse d’origine est gardée sans ses paramètres : ils contiennent le jeton du compte.
      photos.push({ ...photo, sourceId: image.id, url: address.split("?")[0], updated: image.updated })
      break
    }
    if (photos.length === before) missed++
  }
  return { photos, missed: photos.length < MAX_PHOTOS ? missed : 0 }
}

/** Cherche la fiche d’un produit et enregistre une proposition. Rien n’est publié ici. */
async function propose(target: Target, signal: AbortSignal): Promise<{ state: State; unchanged?: boolean }> {
  const result = await lookUp(target, signal)
  if (!result.found) {
    // Une fiche déjà publiée reste en ligne et garde son état.
    await sql`
      INSERT INTO product_sheets (product_id, state, reason, checked_at) VALUES (${target.id}, 'absent', ${result.reason}, now())
      ON CONFLICT (product_id) DO UPDATE SET checked_at = now(), reason = EXCLUDED.reason,
        state = CASE WHEN product_sheets.published_at IS NULL THEN 'absent' ELSE product_sheets.state END`
    return { state: "absent" }
  }
  const { sheet, attempt } = result
  const { attributes, conflicts, groups: hidden, unread } = compare(target, sheet, toAttributes(sheet))
  // Une autre référence que celle demandée peut désigner une variante : l’administrateur tranche.
  const codes = sheet.codes.map(normal)
  const asked = normal(attempt.code)
  if (codes.length && !codes.some(code => code.includes(asked) || asked.includes(code))) conflicts.push({ name: "Référence", designation: attempt.code, source: sheet.codes[0] })
  const hand = byHand(target.images).length > 0
  const proposal: Proposal = { attributes, conflicts, unread, groups: toTechnicalSheet(sheet, hidden), category: sheet.category.name }
  const fingerprint = createHash("sha256").update(JSON.stringify([sheet.id, proposal, sheet.images.slice(0, MAX_PHOTOS).map(image => image.address.split("?")[0])])).digest("hex")
  if (fingerprint === target.fingerprint && target.state && target.state !== "absent") {
    await sql`UPDATE product_sheets SET checked_at = now(), reason = NULL WHERE product_id = ${target.id}`
    return { state: target.state, unchanged: true }
  }

  const { photos, missed } = hand ? { photos: [], missed: 0 } : await downloadPhotos(sheet, signal)
  const rows = photos.map((photo, position) => ({
    id: crypto.randomUUID(), position, data: photo.data.toString("base64"), small: photo.small.toString("base64"),
    width: photo.width, height: photo.height, source_id: photo.sourceId, source_url: photo.url, source_updated: photo.updated,
  }))
  // Une seule requête : la proposition et ses photos sont enregistrées ensemble, ou pas du tout.
  await sql`
    WITH old AS (DELETE FROM product_images WHERE product_id = ${target.id} AND source = 'icecat' AND NOT published),
    sheet AS (
      INSERT INTO product_sheets (product_id, state, reason, brand, code, source_id, source_title, fingerprint, proposal, checked_at)
      VALUES (${target.id}, 'proposed', NULL, ${attempt.brand}, ${attempt.code}, ${sheet.id}, ${sheet.title},
        ${missed ? null : fingerprint}, ${JSON.stringify({ ...proposal, missed })}::jsonb, now())
      ON CONFLICT (product_id) DO UPDATE SET state = 'proposed', reason = NULL, brand = EXCLUDED.brand, code = EXCLUDED.code, source_id = EXCLUDED.source_id,
        source_title = EXCLUDED.source_title, fingerprint = EXCLUDED.fingerprint, proposal = EXCLUDED.proposal, checked_at = now())
    INSERT INTO product_images (id, product_id, position, data, small, width, height, source, source_id, source_url, source_updated)
    SELECT r.id, ${target.id}, r.position, decode(r.data, 'base64'), decode(r.small, 'base64'), r.width, r.height, 'icecat', r.source_id, r.source_url, r.source_updated
    FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb)
      AS r(id uuid, position smallint, data text, small text, width smallint, height smallint, source_id text, source_url text, source_updated text)`
  return { state: "proposed" }
}

export type Mode = "new" | "absent" | "old"
export const OLD_AFTER = 90 // jours : la licence demande d’utiliser la version à jour des fiches

/** Produits restant à traiter. Une panne passagère laisse le produit dans la liste, au plus une fois par lancement. */
async function targets(mode: Mode, since: Date, limit: number): Promise<{ rows: Target[]; remaining: number }> {
  const from = since.toISOString()
  const rows = await sql<Target & { remaining: number }>`
    SELECT p.id, p.name, p.description, b.name AS brand, s.search_brand, s.search_code, s.fingerprint, s.state,
      -- Le début de chaque adresse suffit : une photo envoyée à la main pèse jusqu’à 300 Ko.
      (SELECT jsonb_agg(left(value, 200)) FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(p.images) = 'array' THEN p.images ELSE '[]' END)) AS images,
      count(*) OVER ()::int AS remaining
    FROM products p LEFT JOIN brands b ON b.id = p.brand_id LEFT JOIN product_sheets s ON s.product_id = p.id
    WHERE p.product_type = 'sale' AND p.status <> 'archived' AND CASE ${mode}::text
      WHEN 'new' THEN s.product_id IS NULL OR (s.state = 'absent' AND s.reason = 'error' AND s.checked_at < ${from}::timestamptz)
      WHEN 'absent' THEN s.state = 'absent' AND s.checked_at < ${from}::timestamptz
      ELSE s.published_at IS NOT NULL AND s.checked_at < ${from}::timestamptz AND s.checked_at < now() - ${OLD_AFTER} * interval '1 day' END
    ORDER BY p.is_featured DESC NULLS LAST, p.id LIMIT ${limit}`
  return { rows, remaining: rows[0]?.remaining ?? 0 }
}

const LOCK = "fiches:recherche"
/** Un seul lot à la fois, même avec deux onglets ouverts : Icecat ne reçoit jamais deux files de requêtes. */
async function locked<T>(work: () => Promise<T>): Promise<T> {
  const token = Math.floor(Math.random() * 2_000_000_000) + 1
  const [mine] = await sql`
    INSERT INTO rate_limits (key, count, reset_at) VALUES (${LOCK}, ${token}, now() + interval '70 seconds')
    ON CONFLICT (key) DO UPDATE SET count = EXCLUDED.count, reset_at = EXCLUDED.reset_at WHERE rate_limits.reset_at <= now() RETURNING key`
  if (!mine) throw new HttpError(409, "Une recherche est déjà en cours, dans un autre onglet ou chez un collègue.")
  try { return await work() } finally { await sql`DELETE FROM rate_limits WHERE key = ${LOCK} AND count = ${token}` }
}

const PER_PRODUCT = 30_000
const checkVariables = () => {
  const missing = missingVariables()
  if (missing.length) throw new HttpError(503, `Accès Icecat incomplet : ${missing.join(", ")} à renseigner dans Vercel.`)
}

/** Traite quelques produits puis rend la main : le navigateur rappelle jusqu’à la fin, et une coupure ne perd rien. */
export function runBatch(mode: Mode, since = new Date(), { budget = 20_000, limit = 10 } = {}) {
  checkVariables()
  return locked(async () => {
    const start = Date.now()
    const { rows, remaining } = await targets(mode, since, limit)
    const result = { done: 0, proposed: 0, absent: 0, unchanged: 0, failed: 0, remaining: 0 }
    for (const target of rows) {
      if (Date.now() - start > budget) break
      try {
        const { state, unchanged } = await propose(target, AbortSignal.timeout(PER_PRODUCT))
        if (unchanged) result.unchanged++
        else if (state === "proposed") result.proposed++
        else result.absent++
      } catch (error) {
        if (!(error instanceof IcecatError)) throw error
        if (error.fatal) throw new HttpError(502, error.message)
        result.failed++
        await sql`
          INSERT INTO product_sheets (product_id, state, reason, checked_at) VALUES (${target.id}, 'absent', 'error', now())
          ON CONFLICT (product_id) DO UPDATE SET checked_at = now(), reason = CASE WHEN product_sheets.state = 'absent' THEN 'error' ELSE product_sheets.reason END`
      }
      result.done++
    }
    // Rien n’a répondu : inutile de marquer tout le catalogue en échec.
    if (result.failed && result.failed === result.done && remaining > result.done) throw new HttpError(502, "Icecat ne répond pas pour le moment.")
    // Le début de la recherche, à l’heure du serveur, est renvoyé à chaque lot : un produit n’est pas repris deux fois.
    return { ...result, since: since.toISOString(), remaining: Math.max(0, remaining - result.done) }
  })
}

/** Nouvelle recherche d’un seul produit, avec une référence corrigée à la main si besoin. */
export async function searchOne(id: string, search: { brand: string | null; code: string | null }) {
  checkVariables()
  const row = await find(id)
  await sql`
    INSERT INTO product_sheets (product_id, state, reason, search_brand, search_code) VALUES (${id}, 'absent', 'error', ${search.brand}, ${search.code})
    ON CONFLICT (product_id) DO UPDATE SET search_brand = EXCLUDED.search_brand, search_code = EXCLUDED.search_code`
  const target = { ...row, search_brand: search.brand, search_code: search.code, fingerprint: null } as unknown as Target
  try {
    return await locked(() => propose(target, AbortSignal.timeout(PER_PRODUCT)))
  } catch (error) {
    if (error instanceof IcecatError) throw new HttpError(502, error.message + ".")
    throw error
  }
}

// ---- Décision -------------------------------------------------------------------

/**
 * Publie une proposition : photos, caractéristiques et fiche technique.
 * Une valeur ou une photo saisie à la main n’est jamais remplacée.
 */
async function publish(id: string, choice: { photos?: string[]; attributes?: string[] }) {
  const row = await find(id)
  if (row.state !== "proposed") return false
  const proposal = row.proposal as Proposal
  const current = (row.attributes ?? {}) as Attributes
  const before = (row.applied ?? {}) as Attributes
  // Ce que cet écran avait écrit peut être mis à jour ; le reste vient d’une saisie et passe avant la proposition.
  const ours = Object.keys(before).filter(key => current[key] === before[key])
  const applied = Object.fromEntries(Object.entries(proposal.attributes)
    .filter(([key]) => (!choice.attributes || choice.attributes.includes(key)) && (current[key] === undefined || ours.includes(key))))

  const stored = await sql`SELECT id, published FROM product_images WHERE product_id = ${id} AND source = 'icecat' ORDER BY position`
  const waiting = stored.filter(photo => !photo.published)
  const hand = byHand(row.images)
  // Nouvelle version sans photo : celles déjà en ligne restent.
  const photos = (hand.length ? [] : waiting.length ? waiting.filter(photo => !choice.photos || choice.photos.includes(photo.id)) : stored).map(photo => photo.id as string)
  const images = hand.length ? asList(row.images).filter(image => !isOurs(image)) : photos.map(photoAddress)
  const change = hand.length ? null : JSON.stringify(images)
  await sql`
    WITH product AS (
      UPDATE products SET attributes = ${JSON.stringify(applied)}::jsonb || (COALESCE(attributes, '{}'::jsonb) - ${ours}::text[]),
        images = COALESCE(${change}::jsonb, images), thumbnail = CASE WHEN ${change}::text IS NULL THEN thumbnail ELSE ${images[0] ?? null} END, updated_at = now()
      WHERE id = ${id}),
    old AS (DELETE FROM product_images WHERE product_id = ${id} AND source = 'icecat' AND NOT (id = ANY(${photos}::uuid[]))),
    kept AS (UPDATE product_images SET published = true WHERE product_id = ${id} AND id = ANY(${photos}::uuid[]))
    UPDATE product_sheets SET state = 'published', applied = ${JSON.stringify(applied)}::jsonb, sheet = proposal->'groups', published_at = now() WHERE product_id = ${id}`
  return true
}

/** Retire tout ce que cet écran a publié et laisse intact ce qui a été saisi ou modifié à la main. */
async function withdraw(id: string) {
  const row = await find(id)
  if (!row.known) return false
  const current = (row.attributes ?? {}) as Attributes
  const applied = (row.applied ?? {}) as Attributes
  const ours = Object.keys(applied).filter(key => current[key] === applied[key])
  const images = asList(row.images).filter(image => !isOurs(image))
  const change = images.length === asList(row.images).length ? null : JSON.stringify(images)
  await sql`
    WITH product AS (
      UPDATE products SET attributes = COALESCE(attributes, '{}'::jsonb) - ${ours}::text[], images = COALESCE(${change}::jsonb, images),
        thumbnail = CASE WHEN thumbnail LIKE '/media/fiche/%' THEN NULL ELSE thumbnail END, updated_at = now() WHERE id = ${id}),
    old AS (DELETE FROM product_images WHERE product_id = ${id} AND source = 'icecat')
    UPDATE product_sheets SET state = 'refused', applied = '{}', sheet = NULL, published_at = NULL, fingerprint = NULL WHERE product_id = ${id}`
  return true
}

/** Refuser une nouvelle version garde l’ancienne en ligne ; refuser une première proposition ne publie rien. */
async function refuse(id: string) {
  const [row] = await sql`
    WITH old AS (DELETE FROM product_images WHERE product_id = ${id} AND source = 'icecat' AND NOT published)
    UPDATE product_sheets SET state = CASE WHEN published_at IS NULL THEN 'refused' ELSE 'published' END WHERE product_id = ${id} AND state = 'proposed' RETURNING product_id`
  return Boolean(row)
}

export type Decision = { action: "publish" | "refuse" | "withdraw"; ids: string[]; photos?: string[]; attributes?: string[] }

export async function decide({ action, ids, photos, attributes }: Decision) {
  const single = ids.length === 1
  let done = 0, skipped = 0
  // En groupe, un produit dont la fiche contredit la désignation n’est jamais publié : il se vérifie un par un.
  const flagged = action === "publish" && !single
    ? new Set((await sql`SELECT product_id FROM product_sheets WHERE product_id = ANY(${ids}) AND jsonb_array_length(COALESCE(proposal->'conflicts', '[]')) > 0`).map(row => row.product_id as string))
    : new Set<string>()
  for (const id of ids) {
    if (flagged.has(id)) { skipped++; continue }
    const ok = action === "publish" ? await publish(id, single ? { photos, attributes } : {}) : action === "refuse" ? await refuse(id) : await withdraw(id)
    if (ok) done++
    else skipped++
  }
  return { done, skipped }
}
