"use client"

import { useState } from "react"
import { EntityPage } from "@/components/admin/entity-page"
import { ImageField } from "@/components/admin/image-field"
import { Badge, Check } from "@/components/admin/ui"
import { Field, formText, TextField } from "@/components/shop/fields"
import type { listBrands } from "@/lib/admin/taxonomy"

type Brand = Awaited<ReturnType<typeof listBrands>>[number]
const nameOf = (brand: Brand) => brand.name

function useBrandForm(brand: Brand | null) {
  const [logo, setLogo] = useState<string[]>(brand?.logo && !brand.logo.includes("placeholder") ? [brand.logo] : [])
  return {
    fields: <>
      <Field label="Nom" name="name" defaultValue={brand?.name} maxLength={255} />
      <Field label="Adresse de la page" optional name="slug" defaultValue={brand?.slug} maxLength={255} hint="Laissez vide pour la créer depuis le nom." />
      <TextField label="Description" optional name="description" defaultValue={brand?.description ?? ""} maxLength={2000} rows={3} />
      <Field label="Site du fabricant" optional name="website" type="url" defaultValue={brand?.website ?? ""} maxLength={500} placeholder="https://" />
      <ImageField label="Logo" value={logo} onChange={setLogo} size={500} />
      <Check label="Visible dans la boutique" name="isActive" defaultChecked={brand?.isActive ?? true} />
    </>,
    read: (data: FormData) => ({ name: formText(data, "name"), slug: formText(data, "slug"), description: formText(data, "description"), website: formText(data, "website"), logo: logo[0] ?? null, isActive: data.get("isActive") === "on" }),
  }
}

export default function BrandsPage() {
  return <EntityPage<Brand> path="brands" title="Marques" add="Ajouter une marque" name={nameOf} form={useBrandForm}
    columns={[
      { title: "Marque", render: item => <><b className="font-display">{item.name}</b><span className="block text-[13px] text-steel">/marques/{item.slug}</span></> },
      { title: "Produits en ligne", render: item => item.productCount },
      { title: "État", render: item => <Badge tone={item.isActive ? "good" : "neutral"}>{item.isActive ? "Visible" : "Masquée"}</Badge> },
    ]} />
}
