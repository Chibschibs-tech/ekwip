import { createProduct, listProducts } from "@/lib/admin/products"
import { refreshShop } from "@/lib/admin/refresh"
import { product } from "@/lib/admin/schemas"
import { adminRoute, IMAGE_BODY, json, readJson } from "@/lib/http"

export const GET = adminRoute(async () => json(await listProducts()))

export const POST = adminRoute(async request => {
  const created = await createProduct(await readJson(request, product, IMAGE_BODY))
  refreshShop()
  return json(created, 201)
})
