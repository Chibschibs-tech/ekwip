import { deleteRequest, updateRequest } from "@/lib/admin/sales"
import { requestUpdate } from "@/lib/admin/schemas"
import { adminRoute, json, readJson } from "@/lib/http"

type Params = { id: string }

export const PUT = adminRoute<Params>(async (request, { params }) =>
  json(await updateRequest(params.id, (await readJson(request, requestUpdate)).status)))

export const DELETE = adminRoute<Params>(async (_request, { params }) => {
  await deleteRequest(params.id)
  return json({ success: true })
})
