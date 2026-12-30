import type { MetadataRoute } from "next"
import { openRanges, rangeAddress } from "@/lib/catalogue/gammes"
import { getCatalogue } from "@/lib/catalogue/store"
import { site } from "@/lib/site"
import { paths } from "@/vitrine/navigation.mjs"

// Lu à la demande : les produits viennent de la base, qui n’est pas requise à la compilation.
export const dynamic = "force-dynamic"

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const fixed = [...Object.values(paths), "/boutique", "/marques", "/devis-informatique"].map(path => ({ url: site.origin + (path === "/" ? "" : path) }))
  try {
    const { categories, brands, entries } = await getCatalogue()
    return [
      ...fixed,
      ...categories.filter(item => item.count > 0).map(item => ({ url: `${site.origin}/boutique/${item.slug}` })),
      ...openRanges({ entries }).map(({ range }) => ({ url: site.origin + rangeAddress(range) })),
      ...brands.filter(item => item.count > 0).map(item => ({ url: `${site.origin}/marques/${item.slug}` })),
      ...entries.map(({ detail, updatedAt }) => ({ url: `${site.origin}/boutique/produit/${detail.slug}`, lastModified: updatedAt })),
    ]
  } catch (error) {
    console.error("Ekwip: plan du site sans catalogue", error)
    return fixed
  }
}
