import { readPhoto } from "@/lib/catalogue/fiche"
import { adminRoute, failure } from "@/lib/http"

/** Aperçu d’une photo proposée, avant sa publication. */
export const GET = adminRoute<{ id: string }>(async (request, { params }) => {
  const photo = await readPhoto(params.id, { small: !new URL(request.url).searchParams.has("grand"), proposed: true })
  if (!photo) return failure("Image introuvable.", 404)
  return new Response(new Uint8Array(photo), { headers: { "Content-Type": "image/webp", "X-Content-Type-Options": "nosniff" } })
})
