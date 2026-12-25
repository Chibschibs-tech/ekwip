import "server-only"
import { revalidatePath, revalidateTag } from "next/cache"
import { CATALOGUE_TAG } from "../catalogue/store"

/** Rend une modification du catalogue visible tout de suite, sur toutes les instances du site. */
export function refreshShop() {
  revalidateTag(CATALOGUE_TAG, { expire: 0 })
  revalidatePath("/boutique", "layout")
  revalidatePath("/marques", "layout")
}
