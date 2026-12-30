"use client"

import { useState } from "react"
import { useAdminData } from "@/components/admin/api"
import { Classement } from "@/components/admin/classement"
import { EntityPage } from "@/components/admin/entity-page"
import { ImageField } from "@/components/admin/image-field"
import { Badge, Check, SelectField } from "@/components/admin/ui"
import { Field, formText, TextField } from "@/components/shop/fields"
import type { listCategories, listFamilies } from "@/lib/admin/taxonomy"

type Category = Awaited<ReturnType<typeof listCategories>>[number]
const nameOf = (category: Category) => category.name

function useCategoryForm(category: Category | null) {
  const families = useAdminData<Awaited<ReturnType<typeof listFamilies>>>("families")
  const [image, setImage] = useState<string[]>(category?.image ? [category.image] : [])
  return {
    fields: <>
      <Field label="Nom" name="name" defaultValue={category?.name} maxLength={255} />
      <Field label="Adresse de la page" optional name="slug" defaultValue={category?.slug} maxLength={255} hint={category ? "La modifier change l’adresse publique : les anciens liens ne fonctionneront plus." : "Laissez vide pour la créer depuis le nom."} />
      <TextField label="Description" optional name="description" defaultValue={category?.description ?? ""} maxLength={2000} rows={3} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField key={families.data ? "ready" : "loading"} label="Famille" name="familyId" defaultValue={category?.familyId ?? ""}><option value="">Aucune</option>{families.data?.map(family => <option key={family.id} value={family.id}>{family.name}</option>)}</SelectField>
        <Field label="Ordre d’affichage" name="order" type="number" step={1} defaultValue={category?.order ?? 0} />
      </div>
      <ImageField label="Image" value={image} onChange={setImage} size={800} />
      <Check label="Visible dans la boutique" name="isActive" defaultChecked={category?.isActive ?? true} />
    </>,
    read: (data: FormData) => ({
      name: formText(data, "name"), slug: formText(data, "slug"), description: formText(data, "description"), order: formText(data, "order") || 0,
      familyId: families.data ? formText(data, "familyId") : category?.familyId ?? null, image: image[0] ?? null, isActive: data.get("isActive") === "on",
    }),
  }
}

export default function CategoriesPage() {
  return <EntityPage<Category> path="categories" title="Catégories" intro="Une catégorie sans produit en ligne n’apparaît pas dans la boutique." add="Ajouter une catégorie" name={nameOf} form={useCategoryForm} above={reload => <Classement onDone={reload} />}
    columns={[
      { title: "Catégorie", render: item => <><b className="font-display">{item.name}</b><span className="block text-[13px] text-steel">/boutique/{item.slug}</span></> },
      { title: "Produits en ligne", render: item => item.productCount },
      { title: "Ordre", render: item => item.order },
      { title: "État", render: item => <Badge tone={item.isActive ? "good" : "neutral"}>{item.isActive ? "Visible" : "Masquée"}</Badge> },
    ]} />
}
