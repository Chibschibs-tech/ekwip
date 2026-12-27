import { newList } from "@/lib/admin/suppliers/schemas"
import { createList } from "@/lib/admin/suppliers/store"
import { adminRoute, IMAGE_BODY, json, readJson } from "@/lib/http"

export const POST = adminRoute(async (request, { session }) =>
  json(await createList(await readJson(request, newList, IMAGE_BODY), session.email), 201))
