import { runBatch } from "@/lib/admin/fiches"
import { sheetBatch } from "@/lib/admin/schemas"
import { adminRoute, json, readJson } from "@/lib/http"

// Un lot dure 20 secondes environ, 50 au plus.
export const maxDuration = 60

export const POST = adminRoute(async request => {
  const { mode, since } = await readJson(request, sheetBatch)
  return json(await runBatch(mode, since))
})
