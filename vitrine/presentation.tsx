import type { Metadata } from "next"
import { markup, pageDetails } from "./document.mjs"
import { paths } from "./navigation.mjs"
import { Interactions } from "./interactions-client"

export type Section = keyof typeof paths
export const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://ekwip.ma").origin

export function metadataFor(id: Section): Metadata {
  const { title, description } = pageDetails(id)
  const url = origin + paths[id]
  const image = id === "rento" || id === "equipements" ? "rento" : id === "marketing" ? "demand" : "chevron"
  const images = [origin + "/vitrine/" + image + ".webp"]
  return {
    title: { absolute: title }, description, keywords: null,
    alternates: { canonical: url },
    openGraph: { type: "website", locale: "fr_MA", siteName: "Ekwip", url, title, description, images },
    twitter: { card: "summary_large_image", title, description, images },
  }
}

export function Vitrine({ id }: { id: Section }) {
  const { title, description } = pageDetails(id)
  const url = origin + paths[id]
  const publisher = {
    "@type": "Organization", "@id": origin + "/#ekwip", name: "Ekwip", url: origin,
    logo: origin + "/images/logo-black.png", telephone: "+212660703622", email: "contact@ekwip.ma",
    address: { "@type": "PostalAddress", streetAddress: "30 boulevard Rahal El Meskini", addressLocality: "Casablanca", addressCountry: "MA" },
  }
  const data = {
    "@context": "https://schema.org", "@graph": [publisher, {
      "@type": id === "contact" ? "ContactPage" : id === "equipe" ? "AboutPage" : "WebPage",
      url, name: title, description, inLanguage: "fr-MA", publisher: { "@id": publisher["@id"] },
    }],
  }
  return <>
    <link rel="stylesheet" href={"/vitrine/site.css?v=" + process.env.VITRINE_VERSION} precedence="vitrine" />
    <link rel="preload" href="/vitrine/manrope.woff" as="font" type="font/woff" crossOrigin="anonymous" />
    <link rel="preload" href="/vitrine/inter.woff" as="font" type="font/woff" crossOrigin="anonymous" />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />
    <div id="vitrine" key={id} data-page={id} dangerouslySetInnerHTML={{ __html: markup(id) }} />
    <Interactions section={id} />
  </>
}
