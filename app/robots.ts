import type { MetadataRoute } from "next"
import { site } from "@/lib/site"

const PRIVATE = ["/api/", "/admin", "/portail-client", "/boutique/panier", "/boutique/checkout", "/boutique/confirmation"]
/**
 * Robots qui alimentent des modèles d’IA ou des collections de contenus. Les conditions d’usage d’Open Icecat demandent de les écarter
 * des fiches et des photos des fabricants : la règle s’applique dès que l’accès Icecat est configuré. Les moteurs de recherche, y compris ceux des assistants, gardent l’accès.
 */
const HARVESTERS = ["AI2Bot", "Applebot-Extended", "Bytespider", "CCBot", "ClaudeBot", "cohere-ai", "Diffbot", "Google-Extended", "GPTBot", "ImagesiftBot", "meta-externalagent", "omgili"]

export default function robots(): MetadataRoute.Robots {
  return {
    // Les pages privées portent aussi « noindex ». Les listes filtrées restent accessibles : elles portent « noindex ».
    rules: [
      { userAgent: "*", allow: "/", disallow: PRIVATE },
      // Un robot suit un seul groupe : les pages privées sont répétées ici.
      ...(process.env.ICECAT_USERNAME ? [{ userAgent: HARVESTERS, allow: "/", disallow: [...PRIVATE, "/boutique/produit/", "/media/fiche/"] }] : []),
    ],
    sitemap: site.origin + "/sitemap.xml",
  }
}
