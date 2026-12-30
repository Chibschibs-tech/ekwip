import { z } from "zod"
import { applyClassement, classementState, undoClassement } from "@/lib/admin/classement"
import { refreshShop } from "@/lib/admin/refresh"
import { adminRoute, json, readJson } from "@/lib/http"

const body = z.object({ action: z.enum(["appliquer", "annuler"]) })

export const GET = adminRoute(async () => json(await classementState()))
export const POST = adminRoute(async request => {
  const { action } = await readJson(request, body)
  const state = action === "appliquer" ? await applyClassement() : await undoClassement()
  refreshShop()
  return json(state)
})
