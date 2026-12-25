/** Coordonnées et adresse publique du site, à un seul endroit. */
const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://ekwip.ma").origin

export const site = {
  origin,
  shareImage: { url: origin + "/images/partage-ekwip.jpg", width: 1200, height: 630, alt: "Ekwip, conseil et ingénierie digitale à Casablanca" },
  shopImage: { url: origin + "/images/partage-boutique.jpg", width: 1200, height: 630, alt: "Boutique Ekwip, matériel informatique professionnel" },
  name: "Ekwip",
  legalName: "EKWIP SAS",
  email: "contact@ekwip.ma",
  sales: "sales@ekwip.ma",
  phone: "+212660703622",
  phoneLabel: "06 60 70 36 22",
  street: "30 Bd Rahal El Meskini, étage 2, apt 5",
  city: "Casablanca",
  ice: "003557447000077",
}

export const whatsapp = (text?: string) => `https://wa.me/${site.phone.slice(1)}${text ? "?text=" + encodeURIComponent(text) : ""}`

export const organization = {
  "@type": "Organization", "@id": origin + "/#ekwip", name: site.name, legalName: site.legalName, url: origin,
  logo: origin + "/images/logo-black.png", telephone: site.phone, email: site.email,
  address: { "@type": "PostalAddress", streetAddress: site.street, addressLocality: site.city, addressCountry: "MA" },
}

/** Données structurées, sans possibilité de fermer la balise script depuis un nom de produit. */
export const jsonLd = (...graph: object[]) =>
  JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c")
