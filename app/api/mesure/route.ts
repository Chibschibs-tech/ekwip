import { z } from "zod"
import { errorResponse, failure, noStore, readJson } from "@/lib/http"
import { sameSite } from "@/lib/origin"
import { cleanOrigin } from "@/lib/origine"
import { CLICK_KINDS, countClick } from "@/lib/origine-base"
import { allow, clientIp } from "@/lib/rate-limit"

const click = z.object({ genre: z.enum(CLICK_KINDS), origine: z.unknown().transform(cleanOrigin) })

/** Compte les clics sur WhatsApp et sur le numéro de téléphone, sans identifier le visiteur. */
export async function POST(request: Request) {
  try {
    if (!sameSite(request)) return failure("Origine non autorisée.", 403)
    const { genre, origine } = await readJson(request, click, 4096)
    if (await allow("clic", clientIp(request), { limit: 20, seconds: 600 })) await countClick(genre, origine)
    return new Response(null, { status: 204, headers: noStore })
  } catch (error) { return errorResponse(error) }
}
