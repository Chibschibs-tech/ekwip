import { listBrands, saveBrand } from "@/lib/admin/taxonomy"
import { refreshShop } from "@/lib/admin/refresh"
import { brand } from "@/lib/admin/schemas"
import { adminRoute, json, readJson, IMAGE_BODY } from "@/lib/http"

export const GET = adminRoute(async () => json(await listBrands()))

export const POST = adminRoute(async request => {
  const saved = await saveBrand(null, await readJson(request, brand, IMAGE_BODY))
  refreshShop()
  return json(saved, 201)
})
