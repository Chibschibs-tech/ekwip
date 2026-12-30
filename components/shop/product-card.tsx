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

/** Une ligne sur téléphone, une carte dès 480 px. « tile » garde la carte partout, pour les rangées à faire défiler. */
export function ProductCard({ product, priority = false, heading: Heading = "h2", tile = false }: { product: ProductSummary; priority?: boolean; heading?: "h2" | "h3"; tile?: boolean }) {
  const reduction = discount(product)
  return (
    <article className={"group relative overflow-hidden rounded-xl border border-line bg-white transition-colors hover:border-[#8fb0cd] " + (tile ? "flex flex-col" : "grid grid-cols-[112px_1fr] min-[480px]:flex min-[480px]:flex-col")}>
      <div className="relative">
        <ProductVisual image={product.image} name={product.name} category={product.category?.name} priority={priority}
          className={tile ? "aspect-[4/3] w-full" : "h-full w-full min-[480px]:aspect-[4/3] min-[480px]:h-auto"} />
        {reduction > 0 && <span className="absolute left-2 top-2 rounded-md bg-navy px-2 py-1 font-display text-xs font-bold text-white min-[480px]:left-3 min-[480px]:top-3">−{reduction} %</span>}
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-3.5 sm:p-4">
        {product.brand && <p className="text-[13px] text-steel">{product.brand.name}</p>}
        <Heading className="mt-0.5 line-clamp-3 text-[15px] leading-snug sm:text-base">
          {/* Le lien couvre la carte ; le bouton reste au-dessus. */}
          <Link href={`/boutique/produit/${product.slug}`} title={product.name} className="after:absolute after:inset-0 group-hover:text-blue">{product.name}</Link>
        </Heading>
        {product.highlights.length > 0 && <p className="mt-1.5 line-clamp-2 text-[13.5px] text-steel">{product.highlights.join(", ")}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div className="min-w-0">
            {product.compareAt && <p className="text-[13px] text-steel"><span className="sr-only">Prix précédent : </span><s>{formatPrice(product.compareAt)}</s></p>}
            <p className="titre whitespace-nowrap text-[19px] tabular-nums text-navy">{formatPrice(product.price)} <span className="font-sans text-[13px] font-normal text-steel">HT</span></p>
            <p className="text-[13px] tabular-nums text-steel">{formatPrice(withVat(product.price))} TTC</p>
          </div>
          <AddToCart compact product={cartItem(product)} label={product.orderable ? "Ajouter au panier" : "Ajouter à ma liste"} className="relative z-10 shrink-0" />
        </div>
        {product.rentable && <p className="mt-2 text-[13px] text-blue">Aussi en location Rento</p>}
      </div>
    </article>
  )
}
