import { z } from "zod"
import { priceCart } from "@/lib/cart"
import { cartItems } from "@/lib/demandes"
import { errorResponse, json, readJson } from "@/lib/http"

/** Prix et disponibilité actuels des articles gardés dans le navigateur. */
export async function POST(request: Request) {
  try {
    const { items } = await readJson(request, z.object({ items: cartItems }), 16 * 1024)
    return json(await priceCart(items))
  } catch (error) {
    return errorResponse(error)
  }
}
