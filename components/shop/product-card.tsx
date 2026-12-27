import Link from "next/link"
import type { ProductSummary } from "@/lib/catalogue/store"
import { formatPrice, withVat } from "@/lib/commerce"
import { AddToCart } from "./add-to-cart"
import type { NewItem } from "./cart-store"
import { ProductVisual } from "./visual"

export const cartItem = (p: ProductSummary): NewItem => ({
  id: p.id, slug: p.slug, name: p.name, sku: p.sku, price: p.price, image: p.image, category: p.category?.name ?? null,
})

export const discount = (p: Pick<ProductSummary, "price" | "compareAt">) =>
  p.compareAt ? Math.round((1 - p.price / p.compareAt) * 100) : 0

export function ProductCard({ product, priority = false, heading: Heading = "h2" }: { product: ProductSummary; priority?: boolean; heading?: "h2" | "h3" }) {
  const reduction = discount(product)
  return (
    <article className="group relative grid grid-cols-[104px_1fr] overflow-hidden rounded-2xl min-[480px]:flex min-[480px]:flex-col border border-line bg-white transition-shadow hover:shadow-[0_12px_28px_#1f3b5714]">
      <div className="relative">
        <ProductVisual image={product.image} name={product.name} category={product.category?.name} priority={priority}
          className="h-full w-full border-r border-line min-[480px]:aspect-[4/3] min-[480px]:h-auto min-[480px]:border-b min-[480px]:border-r-0" />
        {reduction > 0 && <span className="absolute left-2 top-2 rounded-md min-[480px]:left-3 min-[480px]:top-3 bg-navy px-2 py-1 font-display text-xs font-bold text-white">−{reduction} %</span>}
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
        <p className="text-[13px] text-steel">{[product.brand?.name, product.category?.name].filter(Boolean).join(" · ") || "Équipement"}</p>
        <Heading className="mt-1 line-clamp-3 text-base leading-snug sm:text-[17px]">
          {/* Le lien couvre la carte ; le bouton reste au-dessus. */}
          <Link href={`/boutique/produit/${product.slug}`} className="after:absolute after:inset-0 group-hover:text-blue">{product.name}</Link>
        </Heading>
        {product.highlights.length > 0 && (
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {product.highlights.map(item => <li key={item} className="rounded-md bg-mist px-2 py-1 text-[13px] text-[#39516a]">{item}</li>)}
          </ul>
        )}
        <div className="mt-auto pt-3 min-[480px]:pt-4">
          {product.compareAt && <p className="text-[13px] text-steel"><span className="sr-only">Prix précédent : </span><s>{formatPrice(product.compareAt)} HT</s></p>}
          <p className="titre text-xl tabular-nums text-navy">{formatPrice(product.price)} <span className="font-sans text-sm font-normal text-steel">HT</span></p>
          <p className="text-[13px] tabular-nums text-steel">{formatPrice(withVat(product.price))} TTC</p>
          {product.rentable && <p className="mt-1.5 text-[13px] font-bold text-blue">Aussi en location Rento</p>}
          <AddToCart product={cartItem(product)} label={product.orderable ? "Ajouter au panier" : "Ajouter à ma liste"} className="relative z-10 mt-3 min-h-[44px] w-full px-3 py-2 text-sm" />
        </div>
      </div>
    </article>
  )
}
