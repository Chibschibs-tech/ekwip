import { checkout } from "@/lib/demandes"
import { errorResponse, failure, json, readJson } from "@/lib/http"
import { notify } from "@/lib/mail"
import { placeOrder } from "@/lib/orders"
import { sameSite } from "@/lib/origin"
import { allow, clientIp } from "@/lib/rate-limit"

const wait = () => failure("Veuillez patienter dix minutes avant de réessayer.", 429)

export async function POST(request: Request) {
  try {
    if (!sameSite(request)) return failure("Origine non autorisée.", 403)
    if (!await allow("commande", clientIp(request), { limit: 12, seconds: 600 })) return wait()
    const order = await readJson(request, checkout)
    const placed = await placeOrder(order)
    switch (placed.state) {
      case "limited": return wait()
      case "changed": return json({ error: "Un prix a changé depuis l’ajout au panier. Vérifiez le nouveau total avant de confirmer.", cart: placed.cart }, 409)
      case "unavailable": return json({ error: "Un article n’est plus disponible à la commande. Vérifiez votre panier.", cart: placed.cart }, 409)
    }
    // La commande est déjà enregistrée : un échec d’e-mail ne l’annule pas.
    const mail = placed.state === "duplicate" ? "already-recorded" : await notify(placed.demande, placed.number)
    return json({ success: true, orderNumber: placed.number, totals: placed.cart.totals, mail }, placed.state === "saved" ? 201 : 200)
  } catch (error) {
    return errorResponse(error)
  }
}
