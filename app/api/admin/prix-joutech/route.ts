import { z } from "zod"
import { pushKey } from "@/lib/admin/suivi-prix/push"
import { currentState, decide, undo } from "@/lib/admin/suivi-prix/store"
import { refreshShop } from "@/lib/admin/refresh"
import { adminRoute, json, readJson } from "@/lib/http"

const value = z.number().min(0).max(99_999_999)
const body = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["appliquer", "garder"]), field: z.enum(["prix", "stock"]), items: z.array(z.object({ id: z.string().min(1).max(50), ours: value, theirs: value })).min(1).max(2000) }),
  z.object({ action: z.literal("annuler"), batch: z.string().min(1).max(50) }),
])

/** L’adresse et la clé servent à Joutech pour nous envoyer ses modifications. */
export const GET = adminRoute(async () => json({ ...await currentState(), push: { url: "https://ekwip.ma/api/flux/produits", key: pushKey() } }))

export const POST = adminRoute(async (request, { session }) => {
  const input = await readJson(request, body, 512 * 1024)
  const result = input.action === "annuler" ? await undo(input.batch) : await decide(input.field, input.items, input.action === "appliquer", session.email)
  if (input.action !== "garder" && result.done) refreshShop()
  return json(result)
})
