import { deleteProduct, findProduct, updateProduct } from "@/lib/admin/products"
import { refreshShop } from "@/lib/admin/refresh"
import { product } from "@/lib/admin/schemas"
import { adminRoute, IMAGE_BODY, json, readJson } from "@/lib/http"

type Params = { id: string }

export const GET = adminRoute<Params>(async (_request, { params }) => json(await findProduct(params.id)))

export const PUT = adminRoute<Params>(async (request, { params }) => {
  const saved = await updateProduct(params.id, await readJson(request, product, IMAGE_BODY))
  refreshShop()
  return json(saved)
})

export const DELETE = adminRoute<Params>(async (_request, { params }) => {
  await deleteProduct(params.id)
  refreshShop()
  return json({ success: true })
})
