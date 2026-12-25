import { sql } from "@/lib/db"
import { errorResponse, failure } from "@/lib/http"

type Params = { params: Promise<{ kind: string; id: string; index: string }> }

async function read(kind: string, id: string, index: number): Promise<string | null | undefined> {
  switch (kind) {
    case "produit": return (await sql`SELECT COALESCE(images->>${index}::int, CASE WHEN ${index}::int = 0 THEN thumbnail END) AS image
      FROM products WHERE id = ${id}`)[0]?.image
    case "categorie": return (await sql`SELECT image FROM categories WHERE id = ${id}`)[0]?.image
    case "marque": return (await sql`SELECT logo AS image FROM brands WHERE id = ${id}`)[0]?.image
    case "banniere": return index === 1
      ? (await sql`SELECT mobile_image AS image FROM banners WHERE id = ${id}`)[0]?.image
      : (await sql`SELECT image FROM banners WHERE id = ${id}`)[0]?.image
  }
}

/** Sert les images ajoutées depuis l’administration, enregistrées en base64. Le paramètre v change à chaque modification. */
export async function GET(request: Request, { params }: Params) {
  const { kind, id, index } = await params
  if (!/^\d$/.test(index) || id.length > 50) return failure("Image introuvable.", 404)
  try {
    const match = /^data:image\/(png|jpeg|webp|avif|gif);base64,([A-Za-z0-9+/=]+)$/.exec(await read(kind, id, Number(index)) ?? "")
    if (!match) return failure("Image introuvable.", 404)
    const versioned = new URL(request.url).searchParams.has("v")
    return new Response(Buffer.from(match[2], "base64"), {
      headers: {
        "Content-Type": "image/" + match[1],
        "Cache-Control": versioned ? "public, max-age=31536000, s-maxage=31536000, immutable" : "public, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    })
  } catch (error) {
    return errorResponse(error)
  }
}
