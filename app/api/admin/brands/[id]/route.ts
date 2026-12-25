import { deleteBrand, saveBrand } from "@/lib/admin/taxonomy"
import { refreshShop } from "@/lib/admin/refresh"
import { brand } from "@/lib/admin/schemas"
import { adminRoute, json, readJson, IMAGE_BODY } from "@/lib/http"

export const PUT = adminRoute<{ id: string }>(async (request, { params }) => {
  const saved = await saveBrand(params.id, await readJson(request, brand, IMAGE_BODY))
  refreshShop()
  return json(saved)
})

export const DELETE = adminRoute<{ id: string }>(async (_request, { params }) => {
  await deleteBrand(params.id)
  refreshShop()
  return json({ success: true })
})
