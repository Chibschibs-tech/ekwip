import { refreshShop } from "@/lib/admin/refresh"
import { apply } from "@/lib/admin/suppliers/schemas"
import { applyRun } from "@/lib/admin/suppliers/store"
import { adminRoute, json, readJson } from "@/lib/http"

export const maxDuration = 60

export const POST = adminRoute<{ id: string }>(async (request, { params, session }) => {
  const result = await applyRun(params.id, await readJson(request, apply), session.email)
  refreshShop()
  return json(result)
})
