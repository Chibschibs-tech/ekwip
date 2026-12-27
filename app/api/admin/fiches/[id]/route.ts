import { readDetail, searchOne } from "@/lib/admin/fiches"
import { sheetSearch } from "@/lib/admin/schemas"
import { adminRoute, json, readJson } from "@/lib/http"

type Params = { id: string }
export const maxDuration = 60

export const GET = adminRoute<Params>(async (_request, { params }) => json(await readDetail(params.id)))

/** Cherche à nouveau ce produit, avec une référence corrigée si elle est donnée. */
export const POST = adminRoute<Params>(async (request, { params }) => {
  const result = await searchOne(params.id, await readJson(request, sheetSearch))
  return json({ ...result, detail: await readDetail(params.id) })
})
