import { deleteOrder, updateOrder } from "@/lib/admin/sales"
import { orderUpdate } from "@/lib/admin/schemas"
import { adminRoute, json, readJson } from "@/lib/http"

type Params = { id: string }

export const PUT = adminRoute<Params>(async (request, { params }) =>
  json(await updateOrder(params.id, await readJson(request, orderUpdate))))

export const DELETE = adminRoute<Params>(async (_request, { params }) => {
  await deleteOrder(params.id)
  return json({ success: true })
})
