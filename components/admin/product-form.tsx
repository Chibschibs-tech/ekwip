"use client"

import { Plus, Trash2 } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, type FormEvent } from "react"
import { Field, formText, TextField } from "@/components/shop/fields"
import type { AdminProduct } from "@/lib/admin/products"
import type { listAttributes, listBrands, listCategories } from "@/lib/admin/taxonomy"
import { labelFor, PLANS, readSpecs } from "@/lib/catalogue/specs"
import { formatPrice, withVat } from "@/lib/commerce"
import { adminFetch, messageOf, useAdminData } from "./api"
import { ImageField } from "./image-field"
import { PRODUCT_STATUS } from "./labels"
import { useNotice } from "./notice"
import { PriceLock } from "./suppliers/price-lock"
import { Check, Loading, PageTitle, SelectField, slim } from "./ui"

type Category = Awaited<ReturnType<typeof listCategories>>[number]
type Brand = Awaited<ReturnType<typeof listBrands>>[number]
type Attribute = Awaited<ReturnType<typeof listAttributes>>[number]
type Duration = { duration: number; monthlyFee: number; upfrontContribution: number }

export function ProductForm({ product }: { product: AdminProduct | null }) {
  const router = useRouter()
  const notice = useNotice()
  const categories = useAdminData<Category[]>("categories")
  const brands = useAdminData<Brand[]>("brands")
  const attributes = useAdminData<Attribute[]>("attributes")
  const [images, setImages] = useState<string[]>(() => (product?.images ?? []).filter((image: string) => !image.includes("placeholder")))
  const [category, setCategory] = useState<string>(product?.categoryId ?? "")
  const [type, setType] = useState<string>(product?.productType ?? "sale")
  const [price, setPrice] = useState(product ? String(product.price) : "")
  const [cost, setCost] = useState(product?.costPrice ? String(product.costPrice) : "")
  const [durations, setDurations] = useState<Duration[]>(product?.rentalDurations ?? [])
  const [designation, setDesignation] = useState({ name: product?.name ?? "", description: product?.description ?? "" })
  const [saving, setSaving] = useState(false)

  const values = (product?.attributes ?? {}) as Record<string, string>
  if (!categories.data || !brands.data || !attributes.data) {
    return <Loading error={categories.error || brands.error || attributes.error} retry={() => { categories.reload(); brands.reload(); attributes.reload() }} />
  }
  const plan: string[] = PLANS[category] ?? []
  const place = (id: string) => { const index = plan.indexOf(id); return index < 0 ? plan.length : index }
  const relevant = attributes.data.filter(item => item.categories.length === 0 || item.categories.includes(category)).sort((a, b) => place(a.id) - place(b.id))
  // Ce que la boutique lit déjà dans le nom et la description, sans rien enregistrer.
  const read = readSpecs({ ...designation, category }) as Record<string, string>
  // Une valeur déjà saisie pour une autre catégorie n’est pas perdue à l’enregistrement.
  const known = new Set(relevant.map(item => item.id))
  const margin = Number(price) > 0 && Number(cost) > 0 ? Math.round((1 - Number(cost) / Number(price)) * 1000) / 10 : null

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const kept = Object.fromEntries(Object.entries(values).filter(([key, value]) => !known.has(key) && typeof value === "string"))
    const entered = Object.fromEntries(relevant.map(item => [item.id, formText(data, "attribute:" + item.id)]).filter(([, value]) => value))
    setSaving(true)
    try {
      await adminFetch(product ? "products/" + product.id : "products", {
        method: product ? "PUT" : "POST",
        body: {
          name: formText(data, "name"), sku: formText(data, "sku"), slug: formText(data, "slug"), description: String(data.get("description") ?? ""),
          shortDescription: product?.shortDescription ?? null, categoryId: category, brandId: formText(data, "brandId"), productType: type,
          status: formText(data, "status"), price, compareAtPrice: formText(data, "compareAtPrice"), costPrice: cost,
          stockQuantity: formText(data, "stockQuantity") || 0, lowStockThreshold: formText(data, "lowStockThreshold") || 0,
          isFeatured: data.get("isFeatured") === "on", images, attributes: { ...kept, ...entered }, rentalDurations: type === "rent" ? durations : null,
        },
      })
      notice(`« ${formText(data, "name")} » est enregistré.`)
      router.push("/admin/catalogue/products")
    } catch (problem) { notice(messageOf(problem), true); setSaving(false) }
  }

  return (
    <form onSubmit={submit}>
      <PageTitle title={product ? "Modifier le produit" : "Ajouter un produit"} intro={product?.name}>
        <Link href="/admin/catalogue/products" className="bouton bouton-contour">Annuler</Link>
        <button type="submit" disabled={saving} className="bouton bouton-plein">{saving ? "Enregistrement…" : "Enregistrer"}</button>
      </PageTitle>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <section className="panneau space-y-4">
            <Field label="Nom" name="name" defaultValue={product?.name} maxLength={255} onChange={event => setDesignation({ ...designation, name: event.target.value })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Référence (SKU)" name="sku" defaultValue={product?.sku} maxLength={100} />
              <Field label="Adresse de la page" optional name="slug" defaultValue={product?.slug} maxLength={255} hint="Laissez vide pour la créer depuis le nom." />
            </div>
            <TextField label="Description" optional name="description" defaultValue={product?.description ?? ""} rows={7} maxLength={20_000} onChange={event => setDesignation({ ...designation, description: event.target.value })} />
            <p className="!mt-1.5 text-[13px] text-steel">Une désignation d’une seule ligne est découpée en caractéristiques dans la boutique. La mention « Référence fournisseur » n’est jamais affichée aux visiteurs.</p>
          </section>
          <section className="panneau"><ImageField label="Photos" value={images} onChange={setImages} max={8} hint="La première photo est affichée dans la boutique. Les fichiers sont réduits avant l’envoi." /></section>
          {relevant.length > 0 && (
            <section className="panneau">
              <h2 className="text-xl">Caractéristiques</h2>
              <p className="mb-4 mt-1.5 max-w-[70ch] text-[13px] text-steel">Elles servent aux filtres et à la fiche technique. La boutique lit les plus courantes dans la désignation : choisissez une valeur seulement si la lecture manque ou se trompe.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                {relevant.map(item => item.type === "select" ? (
                  <SelectField key={item.id} label={labelFor(item.id, category, item.name)} name={"attribute:" + item.id} defaultValue={values[item.id] ?? ""}>
                    <option value="">{read[item.id] ? "Lu dans la désignation : " + read[item.id] : "Non précisé"}</option>
                    {[...new Set([...item.values, ...(values[item.id] ? [values[item.id]] : [])])].map((value: string) => <option key={value}>{value}</option>)}
                  </SelectField>
                ) : <Field key={item.id} label={labelFor(item.id, category, item.name)} optional name={"attribute:" + item.id} defaultValue={values[item.id] ?? ""} maxLength={500} />)}
              </div>
            </section>
          )}
          {type === "rent" && <Durations value={durations} onChange={setDurations} />}
        </div>
        <div className="space-y-6">
          <section className="panneau space-y-4">
            <SelectField label="État" name="status" defaultValue={product?.status ?? "draft"}>{Object.entries(PRODUCT_STATUS).map(([value, { name }]) => <option key={value} value={value}>{name}</option>)}</SelectField>
            <SelectField label="Utilisation" value={type} onChange={event => setType(event.target.value)}><option value="sale">Vente en boutique</option><option value="rent">Location</option></SelectField>
            <SelectField label="Catégorie" value={category} onChange={event => setCategory(event.target.value)} required><option value="">Choisir</option>{categories.data.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectField>
            <SelectField label="Marque" name="brandId" defaultValue={product?.brandId ?? ""}><option value="">Aucune</option>{brands.data.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectField>
            <Check label="Mettre en avant dans la boutique" name="isFeatured" defaultChecked={product?.isFeatured} />
          </section>
          <section className="panneau space-y-4">
            <Field label={type === "rent" ? "Loyer mensuel HT" : "Prix de vente HT"} type="number" min={0.01} step={0.01} inputMode="decimal" value={price} onChange={event => setPrice(event.target.value)} hint={Number(price) > 0 ? formatPrice(withVat(Number(price))) + " TTC" : undefined} />
            {product && type === "sale" && <PriceLock productId={product.id} />}
            <Field label="Prix barré HT" optional name="compareAtPrice" type="number" min={0} step={0.01} inputMode="decimal" defaultValue={product?.compareAtPrice ?? ""} hint="Affiché seulement s’il dépasse le prix de vente." />
            <Field label="Prix d’achat HT" optional type="number" min={0} step={0.01} inputMode="decimal" value={cost} onChange={event => setCost(event.target.value)} hint={margin === null ? "Jamais visible dans la boutique." : `Marge : ${margin.toLocaleString("fr-FR")} % du prix de vente. Jamais visible dans la boutique.`} />
            <div className="grid grid-cols-2 gap-4">
              <Field label="Stock" name="stockQuantity" type="number" min={0} step={1} inputMode="numeric" defaultValue={product?.stockQuantity ?? 0} />
              <Field label="Seuil d’alerte" name="lowStockThreshold" type="number" min={0} step={1} inputMode="numeric" defaultValue={product?.lowStockThreshold ?? 5} />
            </div>
            <p className="text-[13px] text-steel">À zéro, le produit reste visible mais se demande seulement en devis. La quantité n’est pas affichée aux visiteurs.</p>
          </section>
        </div>
      </div>
    </form>
  )
}

function Durations({ value, onChange }: { value: Duration[]; onChange: (value: Duration[]) => void }) {
  const set = (index: number, change: Partial<Duration>) => onChange(value.map((item, i) => (i === index ? { ...item, ...change } : item)))
  return (
    <section className="panneau">
      <h2 className="text-xl">Durées de location</h2>
      <ul className="mt-4 space-y-3">
        {value.map((item, index) => (
          <li key={index} className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]">
            {([["duration", "Mois"], ["monthlyFee", "Loyer HT"], ["upfrontContribution", "Apport HT"]] as const).map(([key, name]) => (
              <label key={key} className="etiquette mb-0">{name}<input type="number" min={key === "duration" ? 1 : 0} step={key === "duration" ? 1 : 0.01} required value={item[key]} onChange={event => set(index, { [key]: Number(event.target.value) })} className="champ mt-1.5 h-11 font-sans font-normal" /></label>
            ))}
            <button type="button" aria-label={`Supprimer la durée de ${item.duration} mois`} onClick={() => onChange(value.filter((_, i) => i !== index))} className="grid h-11 w-11 place-items-center rounded-lg text-red-800 hover:bg-mist"><Trash2 className="h-[18px] w-[18px]" aria-hidden="true" /></button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => onChange([...value, { duration: 12, monthlyFee: 0, upfrontContribution: 0 }])} className={"bouton bouton-contour mt-4 " + slim}><Plus className="h-4 w-4" aria-hidden="true" />Ajouter une durée</button>
    </section>
  )
}
