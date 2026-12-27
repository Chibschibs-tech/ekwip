import { settings } from "@/lib/admin/suppliers/schemas"
import { saveSettings } from "@/lib/admin/suppliers/store"
import { adminRoute, json, readJson } from "@/lib/http"

export const maxDuration = 60

export const PUT = adminRoute(async (request, { session }) =>
  json(await saveSettings(await readJson(request, settings), session.email)))
