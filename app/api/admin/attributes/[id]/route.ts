import { deleteAttribute, saveAttribute } from "@/lib/admin/taxonomy"
import { refreshShop } from "@/lib/admin/refresh"
import { attribute } from "@/lib/admin/schemas"
import { adminRoute, json, readJson } from "@/lib/http"

export const PUT = adminRoute<{ id: string }>(async (request, { params }) => {
  const saved = await saveAttribute(params.id, await readJson(request, attribute))
  refreshShop()
  return json(saved)
})

export const DELETE = adminRoute<{ id: string }>(async (_request, { params }) => {
  await deleteAttribute(params.id)
  refreshShop()
  return json({ success: true })
})
