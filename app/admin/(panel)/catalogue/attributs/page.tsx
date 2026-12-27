"use client"

import { useAdminData } from "@/components/admin/api"
import { EntityPage } from "@/components/admin/entity-page"
import { Check, SelectField } from "@/components/admin/ui"
import { Field, formText, TextField } from "@/components/shop/fields"
import type { listAttributes, listCategories } from "@/lib/admin/taxonomy"

type Attribute = Awaited<ReturnType<typeof listAttributes>>[number]
const nameOf = (attribute: Attribute) => attribute.name

function useAttributeForm(attribute: Attribute | null) {
  const categories = useAdminData<Awaited<ReturnType<typeof listCategories>>>("categories")
  return {
    fields: <>
      <Field label="Nom" name="name" defaultValue={attribute?.name} maxLength={255} placeholder="Processeur" />
      <SelectField label="Saisie" name="type" defaultValue={attribute?.type ?? "select"}><option value="select">Liste de choix</option><option value="text">Texte libre</option><option value="number">Nombre</option><option value="color">Couleur</option></SelectField>
      <TextField label="Choix possibles, un par ligne" optional name="values" defaultValue={(attribute?.values ?? []).join("\n")} rows={5} />
      <fieldset><legend className="etiquette">Catégories concernées</legend><p className="mb-1 text-[13px] text-steel">Aucune case cochée : l’attribut est proposé partout.</p>
        <div className="grid gap-x-4 sm:grid-cols-2">{(categories.data ?? []).map(category => <label key={category.id} className="flex min-h-[40px] items-center gap-3"><input type="checkbox" name="categories" value={category.id} defaultChecked={attribute?.categories.includes(category.id)} className="h-5 w-5 accent-[#13385c]" />{category.name}</label>)}</div>
      </fieldset>
      <Check label="Proposer comme filtre dans la boutique" name="isFilterable" defaultChecked={attribute?.isFilterable ?? true} hint="Un filtre apparaît dans une catégorie dès que ses produits ont au moins deux valeurs différentes." />
      <Field label="Ordre d’affichage" name="order" type="number" step={1} defaultValue={attribute?.order ?? 0} />
    </>,
    read: (data: FormData) => ({
      name: formText(data, "name"), slug: attribute?.slug, type: formText(data, "type"), order: formText(data, "order") || 0,
      values: formText(data, "values").split("\n").map(value => value.trim()).filter(Boolean),
      categories: categories.data ? data.getAll("categories") : attribute?.categories ?? [],
      isRequired: attribute?.isRequired ?? false, isFilterable: data.get("isFilterable") === "on", isVariation: attribute?.isVariation ?? false,
    }),
  }
}

export default function AttributesPage() {
  return <EntityPage<Attribute> path="attributes" title="Attributs" intro="Caractéristiques des produits, par exemple le processeur ou la mémoire. Elles servent aux filtres et à la fiche technique de la boutique." add="Ajouter un attribut" name={nameOf} form={useAttributeForm}
    columns={[
      { title: "Attribut", render: item => <b className="font-display">{item.name}</b> },
      { title: "Choix", render: item => <span className="line-clamp-2 max-w-md">{item.values.join(", ") || "Saisie libre"}</span> },
      { title: "Catégories", render: item => item.categories.length || "Toutes" },
      { title: "Filtre", render: item => (item.isFilterable ? "Oui" : "Non") },
    ]} />
}
