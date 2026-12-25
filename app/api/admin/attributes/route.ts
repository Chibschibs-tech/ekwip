import { listAttributes, saveAttribute } from "@/lib/admin/taxonomy"
import { refreshShop } from "@/lib/admin/refresh"
import { attribute } from "@/lib/admin/schemas"
import { adminRoute, json, readJson } from "@/lib/http"

export const GET = adminRoute(async () => json(await listAttributes()))

export const POST = adminRoute(async request => {
  const saved = await saveAttribute(null, await readJson(request, attribute))
  refreshShop()
  return json(saved, 201)
})
