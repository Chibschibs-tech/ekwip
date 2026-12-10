import type { MetadataRoute } from "next"
const baseUrl=process.env.NEXT_PUBLIC_SITE_URL || "https://ekwip.ma"
export default function sitemap():MetadataRoute.Sitemap {
  return ["","/boutique","/marques","/rento","/connect","/tech","/contact","/mentions-legales","/politique-confidentialite"].map(path=>({url:`${baseUrl}${path}`,changeFrequency:path==="/boutique"?"weekly":"monthly",priority:path===""?1:0.7}))
}
