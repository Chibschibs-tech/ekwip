import { moreOffers } from "@/lib/admin/suppliers/schemas"
import { addOffers } from "@/lib/admin/suppliers/store"
import { adminRoute, IMAGE_BODY, json, readJson } from "@/lib/http"

export const POST = adminRoute<{ id: string }>(async (request, { params }) => {
  await addOffers(params.id, await readJson(request, moreOffers, IMAGE_BODY))
  return json({ success: true })
})
