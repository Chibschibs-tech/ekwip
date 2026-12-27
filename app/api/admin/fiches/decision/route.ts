import { decide } from "@/lib/admin/fiches"
import { refreshShop } from "@/lib/admin/refresh"
import { sheetDecision } from "@/lib/admin/schemas"
import { adminRoute, json, readJson } from "@/lib/http"

export const maxDuration = 60

export const POST = adminRoute(async request => {
  const result = await decide(await readJson(request, sheetDecision))
  if (result.done) refreshShop()
  return json(result)
})
