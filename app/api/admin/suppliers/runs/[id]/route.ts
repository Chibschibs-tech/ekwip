import { decision, kindFilter } from "@/lib/admin/suppliers/schemas"
import { decide, dropDraft, readRun } from "@/lib/admin/suppliers/store"
import { adminRoute, json, readJson } from "@/lib/http"

type Params = { id: string }
export const maxDuration = 60

export const GET = adminRoute<Params>(async (request, { params }) => {
  const query = new URL(request.url).searchParams
  return json(await readRun(params.id, {
    kind: kindFilter.safeParse(query.get("groupe")).data ?? null, query: (query.get("q") ?? "").slice(0, 200), page: Number(query.get("page")) || 1,
  }))
})

export const PUT = adminRoute<Params>(async (request, { params, session }) => {
  await decide(params.id, await readJson(request, decision, 128 * 1024), session.email)
  return json({ success: true })
})

export const DELETE = adminRoute<Params>(async (_request, { params }) => {
  await dropDraft(params.id)
  return json({ success: true })
})
