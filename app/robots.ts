import type { MetadataRoute } from "next"
import { site } from "@/lib/site"

export default function robots(): MetadataRoute.Robots {
  return {
    // Les pages privées portent aussi « noindex ». Les filtres de la boutique restent accessibles : leur balise canonique suffit.
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/portail-client", "/boutique/panier", "/boutique/checkout", "/boutique/confirmation"] }],
    sitemap: site.origin + "/sitemap.xml",
  }
}
