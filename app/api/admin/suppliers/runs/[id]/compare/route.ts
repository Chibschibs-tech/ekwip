import { refreshRun } from "@/lib/admin/suppliers/store"
import { adminRoute, json } from "@/lib/http"

export const maxDuration = 60

export const POST = adminRoute<{ id: string }>(async (_request, { params }) => {
  await refreshRun(params.id)
  return json({ success: true })
})
