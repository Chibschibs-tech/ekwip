import { importProducts } from "@/lib/admin/products"
import { refreshShop } from "@/lib/admin/refresh"
import { importRows } from "@/lib/admin/schemas"
import { adminRoute, IMAGE_BODY, json, readJson } from "@/lib/http"

export const maxDuration = 60

export const POST = adminRoute(async request => {
  const { rows, firstRow, options } = await readJson(request, importRows, IMAGE_BODY)
  const result = await importProducts(rows, firstRow, options)
  refreshShop()
  return json(result)
})
