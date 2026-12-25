import { listCategories, saveCategory } from "@/lib/admin/taxonomy"
import { refreshShop } from "@/lib/admin/refresh"
import { category } from "@/lib/admin/schemas"
import { adminRoute, json, readJson, IMAGE_BODY } from "@/lib/http"

export const GET = adminRoute(async () => json(await listCategories()))

export const POST = adminRoute(async request => {
  const saved = await saveCategory(null, await readJson(request, category, IMAGE_BODY))
  refreshShop()
  return json(saved, 201)
})
