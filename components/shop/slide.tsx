import { formatPrice, withVat } from "@/lib/commerce"
import type { Slide } from "@/lib/catalogue/storefront"
import { discount } from "./product-card"
import { ProductVisual } from "./visual"

/** Une slide. Le bord du panneau reprend le chevron du logo Ekwip. Sert aussi d’aperçu dans l’administration. */
export function SlideView({ slide, priority = false, action }: { slide: Slide; priority?: boolean; action: React.ReactNode }) {
  const { product } = slide
  const reduction = product ? discount(product) : 0
  return (
    <div className="slide">
      <div className="slide-corps">
        <div className={"slide-image slide-" + slide.kind}>
          {slide.kind === "produit" && product ? (
            <ProductVisual image={product.image} name={product.name} category={product.category?.name} priority={priority} size={1000} className="h-full w-full !bg-none" />
          ) : slide.image && (
            <picture>
              {slide.mobileImage && <source media="(max-width: 767px)" srcSet={slide.mobileImage} />}
              <img src={slide.image} alt="" loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" />
            </picture>
          )}
        </div>
        <span className="slide-pli" aria-hidden="true" />
        <span className="slide-panneau" aria-hidden="true" />
        <div className="slide-texte">
          <h2>{slide.title}</h2>
          {slide.text && <p className="slide-detail">{slide.text}</p>}
          {product && (
            <div className="slide-prix">
              {product.compareAt && <p className="text-[15px] text-[#c2d6e8]"><span className="sr-only">Prix précédent : </span><s>{formatPrice(product.compareAt)}</s><b className="ml-2.5 rounded-md bg-[#a3c0db] px-2 py-0.5 font-display text-ink">−{reduction} %</b></p>}
              <p className="titre text-[30px] tabular-nums">{formatPrice(product.price)} <span className="font-sans text-base font-normal text-[#c2d6e8]">HT</span></p>
              <p className="text-[15px] tabular-nums text-[#c2d6e8]">{formatPrice(withVat(product.price))} TTC</p>
            </div>
          )}
          {(slide.link || slide.until) && <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3">{slide.link && action}{slide.until && <p className="text-[15px] text-[#c2d6e8]">Jusqu’au {slide.until}</p>}</div>}
        </div>
      </div>
    </div>
  )
}
