import type { Metadata } from "next"
import { ProductForm } from "@/components/admin/product-form"

export const metadata: Metadata = { title: "Ajouter un produit" }

export default function CreateProductPage() {
  return <ProductForm product={null} />
}
