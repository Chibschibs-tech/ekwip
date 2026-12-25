import { changeProducts } from "@/lib/admin/products"
import { refreshShop } from "@/lib/admin/refresh"
import { productBulk } from "@/lib/admin/schemas"
import { adminRoute, json, readJson } from "@/lib/http"

export const POST = adminRoute(async request => {
  const { ids, ...change } = await readJson(request, productBulk, 512 * 1024)
  const updated = await changeProducts(ids, change)
  refreshShop()
  return json({ updated })
})
