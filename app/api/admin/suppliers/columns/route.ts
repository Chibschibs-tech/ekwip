import { columnMap } from "@/lib/admin/suppliers/schemas"
import { saveColumnMap } from "@/lib/admin/suppliers/store"
import { adminRoute, json, readJson } from "@/lib/http"

export const PUT = adminRoute(async request => {
  await saveColumnMap(await readJson(request, columnMap))
  return json({ success: true })
})
