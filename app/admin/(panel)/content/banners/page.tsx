"use client"

import { useState } from "react"
import { EntityPage } from "@/components/admin/entity-page"
import { ImageField } from "@/components/admin/image-field"
import { Badge, Check, formatDate, SelectField } from "@/components/admin/ui"
import { Field, formText } from "@/components/shop/fields"
import type { BannerRow } from "@/lib/admin/taxonomy"

const nameOf = (banner: BannerRow) => banner.title
const day = (value: string | null | undefined) => (value ? new Date(value).toISOString().slice(0, 10) : "")

function useBannerForm(banner: BannerRow | null) {
  const [image, setImage] = useState<string[]>(banner?.image ? [banner.image] : [])
  const [mobile, setMobile] = useState<string[]>(banner?.mobileImage ? [banner.mobileImage] : [])
  return {
    fields: <>
      <Field label="Titre" name="title" defaultValue={banner?.title} maxLength={255} />
      <Field label="Texte" optional name="description" defaultValue={banner?.description ?? ""} maxLength={1000} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Lien" optional name="link" defaultValue={banner?.link ?? ""} maxLength={500} placeholder="/boutique/imprimantes" pattern="(https://|/).*" title="Commence par / ou par https://" />
        <Field label="Texte du lien" optional name="buttonText" defaultValue={banner?.buttonText ?? ""} maxLength={100} placeholder="Découvrir" />
      </div>
      <ImageField label="Image" value={image} onChange={setImage} size={1600} hint="Format paysage, sans texte incrusté : le titre s’affiche par-dessus." />
      <ImageField label="Image pour téléphone (facultatif)" value={mobile} onChange={setMobile} size={1000} />
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Début" optional name="startDate" type="date" defaultValue={day(banner?.startDate)} />
        <Field label="Fin" optional name="endDate" type="date" defaultValue={day(banner?.endDate)} />
        <Field label="Ordre" name="order" type="number" step={1} defaultValue={banner?.order ?? 0} />
      </div>
      {banner && banner.position !== "boutique" && <SelectField label="Emplacement" name="position" defaultValue="boutique"><option value="boutique">Boutique</option></SelectField>}
      <Check label="Active" name="isActive" defaultChecked={banner?.isActive ?? true} />
    </>,
    read: (data: FormData) => ({
      title: formText(data, "title"), description: formText(data, "description"), link: formText(data, "link"), buttonText: formText(data, "buttonText"),
      image: image[0] ?? "", mobileImage: mobile[0] ?? null, isMobileEnabled: mobile.length > 0, position: "boutique",
      startDate: formText(data, "startDate"), endDate: formText(data, "endDate") && formText(data, "endDate") + "T23:59:59", order: formText(data, "order") || 0, isActive: data.get("isActive") === "on",
    }),
  }
}

export default function BannersPage() {
  return <EntityPage<BannerRow> path="banners" title="Bannières" intro="Les trois premières bannières actives s’affichent en haut de la boutique." add="Ajouter une bannière" name={nameOf} form={useBannerForm}
    columns={[
      // eslint-disable-next-line @next/next/no-img-element
      { title: "Bannière", render: item => <span className="flex items-center gap-3"><img src={item.image} alt="" loading="lazy" className="h-12 w-20 shrink-0 rounded-lg object-cover" /><b className="font-display">{item.title}</b></span> },
      { title: "Période", render: item => `${item.startDate ? formatDate(item.startDate) : "Sans début"} – ${item.endDate ? formatDate(item.endDate) : "sans fin"}` },
      { title: "Ordre", render: item => item.order },
      { title: "État", render: item => <Badge tone={item.isActive ? "good" : "neutral"}>{item.isActive ? "Active" : "Inactive"}</Badge> },
    ]} />
}
