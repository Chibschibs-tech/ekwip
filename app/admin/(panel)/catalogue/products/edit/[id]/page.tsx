"use client"

import { use } from "react"
import { useAdminData } from "@/components/admin/api"
import { ProductForm } from "@/components/admin/product-form"
import { Loading } from "@/components/admin/ui"
import type { AdminProduct } from "@/lib/admin/products"

export default function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data, error, reload } = useAdminData<AdminProduct>("products/" + encodeURIComponent(id))
  return data ? <ProductForm product={data} /> : <Loading error={error} retry={reload} />
}
