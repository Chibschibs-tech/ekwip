import type { MetadataRoute } from "next"
import { paths } from "@/vitrine/navigation.mjs"

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://ekwip.ma").origin
  const routes = [...Object.values(paths), "/boutique", "/marques"]
  return routes.map(path => ({ url: origin + path }))
}
