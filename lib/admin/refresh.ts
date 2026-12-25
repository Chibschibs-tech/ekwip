import "server-only"
import { revalidatePath } from "next/cache"
import { invalidateCatalogue } from "../catalogue/store"

/** Une modification du catalogue est visible tout de suite en boutique. */
export function refreshShop() {
  invalidateCatalogue()
  revalidatePath("/boutique", "layout")
  revalidatePath("/marques", "layout")
}
