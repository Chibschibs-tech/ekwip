import { listPhotoProducts, savePhotos } from "@/lib/admin/photos"
import { refreshShop } from "@/lib/admin/refresh"
import { photoBatch } from "@/lib/admin/schemas"
import { adminRoute, IMAGE_BODY, json, readJson } from "@/lib/http"

export const maxDuration = 60

export const GET = adminRoute(async () => json(await listPhotoProducts()))

export const POST = adminRoute(async request => {
  const result = await savePhotos(await readJson(request, photoBatch, IMAGE_BODY))
  if (result.done) refreshShop()
  return json(result)
})
