import { deleteClient, saveClient } from "@/lib/admin/sales"
import { client } from "@/lib/admin/schemas"
import { adminRoute, json, readJson } from "@/lib/http"

export const PUT = adminRoute<{ id: string }>(async (request, { params }) => {
  const saved = await saveClient(params.id, await readJson(request, client))
  return json(saved)
})

export const DELETE = adminRoute<{ id: string }>(async (_request, { params }) => {
  await deleteClient(params.id)
  return json({ success: true })
})
