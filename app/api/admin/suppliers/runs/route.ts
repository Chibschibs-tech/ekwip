import { newRun } from "@/lib/admin/suppliers/schemas"
import { startRun } from "@/lib/admin/suppliers/store"
import { adminRoute, json, readJson } from "@/lib/http"

export const maxDuration = 60

export const POST = adminRoute(async (request, { session }) =>
  json(await startRun((await readJson(request, newRun)).lists, session.email), 201))
