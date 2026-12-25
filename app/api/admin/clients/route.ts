import { listClients, saveClient } from "@/lib/admin/sales"
import { client } from "@/lib/admin/schemas"
import { adminRoute, json, readJson } from "@/lib/http"

export const GET = adminRoute(async () => json(await listClients()))

export const POST = adminRoute(async request => {
  const saved = await saveClient(null, await readJson(request, client))
  return json(saved, 201)
})
