import { listBrandPhotos, publishBrandPhotos } from "@/lib/admin/photos/marques"
import { refreshShop } from "@/lib/admin/refresh"
import { brandPhotoBatch } from "@/lib/admin/schemas"
import { adminRoute, json, readJson } from "@/lib/http"

export const maxDuration = 60

export const GET = adminRoute(async () => json(await listBrandPhotos()))

export const POST = adminRoute(async request => {
  const { skus, replace } = await readJson(request, brandPhotoBatch)
  const result = await publishBrandPhotos(skus, replace)
  if (result.done) refreshShop()
  return json(result)
})
