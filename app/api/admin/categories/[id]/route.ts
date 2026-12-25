import { deleteCategory, saveCategory } from "@/lib/admin/taxonomy"
import { refreshShop } from "@/lib/admin/refresh"
import { category } from "@/lib/admin/schemas"
import { adminRoute, json, readJson, IMAGE_BODY } from "@/lib/http"

export const PUT = adminRoute<{ id: string }>(async (request, { params }) => {
  const saved = await saveCategory(params.id, await readJson(request, category, IMAGE_BODY))
  refreshShop()
  return json(saved)
})

export const DELETE = adminRoute<{ id: string }>(async (_request, { params }) => {
  await deleteCategory(params.id)
  refreshShop()
  return json({ success: true })
})
