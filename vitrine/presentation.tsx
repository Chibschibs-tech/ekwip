import type { Metadata } from "next"
import { Mesure } from "@/components/mesure"
import { jsonLd, organization, site } from "@/lib/site"
import { markup, pageDetails } from "./document.mjs"
import { all, label, paths } from "./navigation.mjs"
import { Interactions } from "./interactions-client"

export type Section = keyof typeof paths
const { origin } = site
const services = new Set(all.map(area => area[0]))
const special = new Set(["sap", "salesforce", "migration"])

export function metadataFor(id: Section): Metadata {
  const { title, description } = pageDetails(id)
  const url = origin + (id === "accueil" ? "" : paths[id])
  const share = id === "rento" ? { ...site.shareImage, url: origin + "/images/partage-rento.jpg", alt: "Rento par Ekwip, location informatique" }
    : id === "equipements" ? site.shopImage : site.shareImage
  return {
    title: { absolute: title }, description, keywords: null,
    alternates: { canonical: url },
    openGraph: { type: "website", locale: "fr_MA", siteName: "Ekwip", url, title, description, images: [share] },
    twitter: { card: "summary_large_image", title, description, images: [share.url] },
  }
}

/** Accueil › Expertises › ERP, CRM et données › Conseil SAP, comme le fil d’Ariane affiché. */
function trail(id: Section): Section[] {
  if (id === "accueil") return []
  const parents: Section[] = special.has(id) ? ["expertises", "erp"] : services.has(id) ? ["expertises"] : id === "rento" ? ["equipements"] : []
  return ["accueil", ...parents, id]
}

export function Vitrine({ id }: { id: Section }) {
  const { title, description } = pageDetails(id)
  const url = origin + (id === "accueil" ? "" : paths[id])
  const about = { "@id": organization["@id"] }
  const crumbs = trail(id)
  const graph: object[] = [organization, {
    "@type": id === "contact" ? "ContactPage" : id === "equipe" ? "AboutPage" : "WebPage",
    url, name: title, description, inLanguage: "fr-MA", publisher: about,
  }]
  if (id === "accueil") graph.push({ "@type": "WebSite", "@id": origin + "/#site", url: origin, name: "Ekwip", inLanguage: "fr-MA", publisher: about })
  if (services.has(id) || id === "rento") graph.push({ "@type": "Service", name: label(id), description, url, provider: about, areaServed: { "@type": "Country", name: "Maroc" } })
  if (crumbs.length) graph.push({ "@type": "BreadcrumbList", itemListElement: crumbs.map((key, index) => ({ "@type": "ListItem", position: index + 1, name: label(key), item: origin + (key === "accueil" ? "" : paths[key]) })) })
  return <>
    <link rel="stylesheet" href={"/vitrine/site.css?v=" + process.env.VITRINE_VERSION} precedence="vitrine" />
    <link rel="preload" href="/vitrine/manrope.woff" as="font" type="font/woff" crossOrigin="anonymous" />
    <link rel="preload" href="/vitrine/inter.woff" as="font" type="font/woff" crossOrigin="anonymous" />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(...graph) }} />
    <div id="vitrine" key={id} data-page={id} dangerouslySetInnerHTML={{ __html: markup(id) }} />
    <Interactions section={id} />
    <Mesure />
  </>
}
