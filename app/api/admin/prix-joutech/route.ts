import { z } from "zod"
import { currentState, decide, undo } from "@/lib/admin/suivi-prix/store"
import { refreshShop } from "@/lib/admin/refresh"
import { adminRoute, json, readJson } from "@/lib/http"

const price = z.number().positive().max(99_999_999)
const body = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["appliquer", "garder"]), items: z.array(z.object({ id: z.string().min(1).max(50), ours: price, theirs: price })).min(1).max(2000) }),
  z.object({ action: z.literal("annuler"), batch: z.string().min(1).max(50) }),
])

export const GET = adminRoute(async () => json(await currentState()))

export const POST = adminRoute(async (request, { session }) => {
  const input = await readJson(request, body, 512 * 1024)
  const result = input.action === "annuler" ? await undo(input.batch) : await decide(input.items, input.action === "appliquer", session.email)
  if (input.action !== "garder" && result.done) refreshShop()
  return json(result)
})
