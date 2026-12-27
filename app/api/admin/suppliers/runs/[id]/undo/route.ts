import { refreshShop } from "@/lib/admin/refresh"
import { undoRun } from "@/lib/admin/suppliers/store"
import { adminRoute, json } from "@/lib/http"

export const maxDuration = 60

export const POST = adminRoute<{ id: string }>(async (_request, { params, session }) => {
  const result = await undoRun(params.id, session.email)
  refreshShop()
  return json(result)
})
