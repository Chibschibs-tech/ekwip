import { MetadataRoute } from "next"

const baseUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://ekwip.ma").origin

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/admin/",
          "/daas/admin/",
          "/boutique/checkout",
          "/boutique/panier",
          "/ma-liste-besoins",
          "/portail-client/",
          "/checkout/",
          "/panier/",
          "/private/",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}
