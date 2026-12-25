import { listBanners, saveBanner } from "@/lib/admin/taxonomy"
import { refreshShop } from "@/lib/admin/refresh"
import { banner } from "@/lib/admin/schemas"
import { adminRoute, json, readJson, IMAGE_BODY } from "@/lib/http"

export const GET = adminRoute(async () => json(await listBanners()))

export const POST = adminRoute(async request => {
  const saved = await saveBanner(null, await readJson(request, banner, IMAGE_BODY))
  refreshShop()
  return json(saved, 201)
})
