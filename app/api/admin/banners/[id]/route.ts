import { deleteBanner, saveBanner } from "@/lib/admin/taxonomy"
import { refreshShop } from "@/lib/admin/refresh"
import { banner } from "@/lib/admin/schemas"
import { adminRoute, json, readJson, IMAGE_BODY } from "@/lib/http"

export const PUT = adminRoute<{ id: string }>(async (request, { params }) => {
  const saved = await saveBanner(params.id, await readJson(request, banner, IMAGE_BODY))
  refreshShop()
  return json(saved)
})

export const DELETE = adminRoute<{ id: string }>(async (_request, { params }) => {
  await deleteBanner(params.id)
  refreshShop()
  return json({ success: true })
})
