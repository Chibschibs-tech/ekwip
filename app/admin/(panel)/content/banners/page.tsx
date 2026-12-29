"use client"

import { useMemo, useState } from "react"
import { useAdminData } from "@/components/admin/api"
import { EntityPage } from "@/components/admin/entity-page"
import { ImageField } from "@/components/admin/image-field"
import { Badge, Check, formatDate, type Tone } from "@/components/admin/ui"
import { Field, formText } from "@/components/shop/fields"
import { SlideView } from "@/components/shop/slide"
import type { AdminProduct } from "@/lib/admin/products"
import type { BannerRow } from "@/lib/admin/taxonomy"
import { linkedProduct, type Slide } from "@/lib/catalogue/storefront"
import { formatPrice } from "@/lib/commerce"

type Product = AdminProduct & { thumbnail: string | null }
const nameOf = (slide: BannerRow) => slide.title
const day = (value: string | null | undefined) => (value ? new Date(value).toISOString().slice(0, 10) : "")
/** « HP EliteBook 640 G11 Intel® Core™ Ultra 5 (jusqu’à 4 » devient « HP EliteBook 640 G11 ». */
const shortName = (name: string) => name.replace(/\s*(?:\(|,|:|intel\b|amd\b).*$/i, "").replace(/\s+/g, " ").trim().slice(0, 60) || name.slice(0, 60)
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()

function useSlideForm(slide: BannerRow | null) {
  const { data: products } = useAdminData<Product[]>("products")
  const [kind, setKind] = useState<"offre" | "produit">(linkedProduct(slide?.link ?? null) ? "produit" : "offre")
  const [slug, setSlug] = useState(linkedProduct(slide?.link ?? null))
  const [search, setSearch] = useState("")
  const [title, setTitle] = useState(slide?.title ?? "")
  const [text, setText] = useState(slide?.description ?? "")
  const [link, setLink] = useState(slide && !linkedProduct(slide.link) ? slide.link ?? "" : "")
  const [button, setButton] = useState(slide?.buttonText ?? "")
  const [end, setEnd] = useState(day(slide?.endDate))
  const [image, setImage] = useState<string[]>(slide?.image ? [slide.image] : [])
  const [mobile, setMobile] = useState<string[]>(slide?.mobileImage ? [slide.mobileImage] : [])

  const onSale = useMemo(() => (products ?? []).filter(product => product.status === "active" && product.productType === "sale"), [products])
  const product = kind === "produit" ? onSale.find(item => item.slug === slug) ?? null : null
  const found = useMemo(() => {
    const words = plain(search).split(/\s+/).filter(Boolean)
    return words.length ? onSale.filter(item => { const all = plain(`${item.name} ${item.sku} ${item.brandName ?? ""}`); return words.every(word => all.includes(word)) }).slice(0, 6) : []
  }, [search, onSale])
  const target = kind === "produit" ? (slug ? "/boutique/produit/" + slug : "") : link

  const preview: Slide = {
    id: "apercu", title: title || "Titre de la slide", text: text || null, link: target || null, action: button || (kind === "produit" ? "Voir le produit" : "Découvrir"),
    kind: image[0] || !product ? "photo" : "produit", image: image[0] ?? null, mobileImage: null, until: end ? new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" }).format(new Date(end)) : null,
    product: product && { name: product.name, price: Number(product.price), compareAt: Number(product.compareAtPrice) > Number(product.price) ? Number(product.compareAtPrice) : null, image: product.thumbnail,
      category: product.categoryName ? { name: product.categoryName, slug: "" } : null, brand: null },
  }

  return {
    fields: <>
      <div aria-label="Aperçu sur ordinateur" role="img" className="pointer-events-none overflow-hidden rounded-xl border border-line [zoom:0.29] sm:[zoom:0.5] md:[zoom:0.7]">
        <div className="min-w-[1200px]"><SlideView slide={preview} action={<span className="bouton bg-white text-navy">{preview.action}</span>} /></div>
      </div>

      <fieldset>
        <legend className="etiquette">Que montre cette slide ?</legend>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {([["offre", "Une offre ou un message", "Avec votre image et le lien de votre choix."], ["produit", "Un produit", "Sa photo et son prix du jour s’affichent seuls."]] as const).map(([value, label, hint]) => (
            <label key={value} className="flex cursor-pointer gap-3 rounded-xl border border-line p-3.5 has-[:checked]:border-navy has-[:checked]:bg-mist">
              <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#13385c]" />
              <span><b className="font-display">{label}</b><span className="block text-[13px] text-steel">{hint}</span></span>
            </label>
          ))}
        </div>
      </fieldset>

      {kind === "produit" && (
        <div>
          {product ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-line p-3">
              <p className="min-w-0"><b className="block truncate font-display">{product.name}</b><span className="text-[13px] text-steel">{product.sku}, {formatPrice(Number(product.price))} HT</span></p>
              <button type="button" onClick={() => setSlug(null)} className="lien shrink-0 text-[15px]">Changer</button>
            </div>
          ) : <>
            <Field label="Produit" name="recherche" type="search" autoComplete="off" value={search} onChange={event => setSearch(event.target.value)} placeholder={products ? "Nom, marque ou référence" : "Chargement des produits…"}
              hint={slug && products ? "Le produit choisi n’est plus en vente. Choisissez-en un autre." : "Le prix barré et la remise viennent de la fiche du produit (champ « Prix barré HT »)."} />
            {found.length > 0 && (
              <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
                {found.map(item => (
                  <li key={item.id}><button type="button" onClick={() => { setSlug(item.slug); setSearch(""); if (!title) setTitle(shortName(item.name)) }} className="flex min-h-[48px] w-full items-center justify-between gap-3 px-3.5 py-2 text-left hover:bg-mist">
                    <span className="min-w-0 truncate">{item.name}</span><span className="shrink-0 text-[13px] text-steel">{formatPrice(Number(item.price))} HT</span></button></li>
                ))}
              </ul>
            )}
            {search && products && !found.length && <p className="mt-2 text-[15px] text-steel">Aucun produit en vente ne correspond.</p>}
          </>}
        </div>
      )}

      <Field label="Titre" name="title" value={title} onChange={event => setTitle(event.target.value)} maxLength={255} hint="Court : une quarantaine de caractères tient sur deux lignes." />
      <Field label="Texte" optional name="description" value={text} onChange={event => setText(event.target.value)} maxLength={1000} hint="Une ou deux phrases. Pour une offre, indiquez les conditions." />
      <div className="grid gap-4 sm:grid-cols-2">
        {kind === "offre" && <Field label="Lien du bouton" optional name="link" value={link} onChange={event => setLink(event.target.value)} maxLength={500} placeholder="/boutique/imprimantes" pattern="(https://|/).*" title="Commence par / ou par https://" />}
        <Field label="Texte du bouton" optional name="buttonText" value={button} onChange={event => setButton(event.target.value)} maxLength={100} placeholder={kind === "produit" ? "Voir le produit" : "Découvrir"} />
      </div>
      <ImageField label={kind === "produit" ? "Image (facultatif : la photo du produit sert sinon)" : "Image"} value={image} onChange={setImage} size={1800}
        hint="Format paysage, 1 800 × 900 pixels au mieux, sans texte. Placez le sujet à droite : le panneau couvre le bord gauche." />
      <ImageField label="Image pour téléphone (facultatif)" value={mobile} onChange={setMobile} size={1000} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Début" optional name="startDate" type="date" defaultValue={day(slide?.startDate)} />
        <Field label="Fin" optional name="endDate" type="date" value={end} onChange={event => setEnd(event.target.value)} hint="Affichée au client. La slide disparaît ensuite." />
        <Field label="Ordre" name="order" type="number" step={1} defaultValue={slide?.order ?? 0} hint="La plus petite valeur passe en premier." />
      </div>
      <Check label="Active" name="isActive" defaultChecked={slide?.isActive ?? true} />
    </>,
    read: (data: FormData) => {
      if (kind === "produit" && !product) throw new Error("Choisissez le produit à montrer.")
      if (kind === "offre" && !image.length) throw new Error("Ajoutez une image à la slide.")
      return {
        title: title.trim(), description: text.trim(), link: target.trim(), buttonText: button.trim(),
        image: image[0] ?? "", mobileImage: mobile[0] ?? null, isMobileEnabled: mobile.length > 0, position: "boutique",
        startDate: formText(data, "startDate"), endDate: end && end + "T23:59:59", order: formText(data, "order") || 0, isActive: data.get("isActive") === "on",
      }
    },
  }
}

const now = () => Date.now()
function stateOf(slide: BannerRow): [string, Tone] {
  if (!slide.isActive) return ["Inactive", "neutral"]
  if (slide.startDate && new Date(slide.startDate).getTime() > now()) return ["À venir", "info"]
  if (slide.endDate && new Date(slide.endDate).getTime() < now()) return ["Terminée", "neutral"]
  return ["En ligne", "good"]
}

export default function SlidesPage() {
  return <EntityPage<BannerRow> path="banners" wide title="Slides de la boutique" add="Ajouter une slide" name={nameOf} form={useSlideForm}
    intro="Le grand slider en haut de la boutique : vos offres et vos produits, six au plus. La première est la plus vue. En dessous de trois, les slides d’origine d’Ekwip complètent."
    columns={[
      { title: "Slide", render: item => <span className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {item.image ? <img src={item.image} alt="" loading="lazy" className="h-12 w-20 shrink-0 rounded-lg object-cover" /> : <span className="grid h-12 w-20 shrink-0 place-items-center rounded-lg bg-mist text-xs text-steel">Produit</span>}
        <b className="font-display">{item.title}</b></span> },
      { title: "Période", render: item => `${item.startDate ? formatDate(item.startDate) : "Sans début"} – ${item.endDate ? formatDate(item.endDate) : "sans fin"}` },
      { title: "Ordre", render: item => item.order },
      { title: "État", render: item => { const [label, tone] = stateOf(item); return <Badge tone={tone}>{label}</Badge> } },
    ]} />
}
