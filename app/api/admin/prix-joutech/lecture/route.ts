import { advance } from "@/lib/admin/suivi-prix/run"
import { adminRoute, json } from "@/lib/http"

export const maxDuration = 60

/** Lecture demandée depuis l’écran, par tranches : l’écran rappelle tant qu’elle n’est pas finie. */
export const POST = adminRoute(async () => json(await advance({ force: true, seconds: 25 })))
