import { exportProducts } from "@/lib/admin/products"
import { adminRoute, json } from "@/lib/http"

export const GET = adminRoute(async request => {
  const query = new URL(request.url).searchParams
  return json(await exportProducts({
    productType: query.get("productType"), categoryId: query.get("categoryId"), status: query.get("status"),
  }))
})
