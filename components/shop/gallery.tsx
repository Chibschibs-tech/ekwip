"use client"

import { useState } from "react"
import { ProductVisual } from "./visual"

export function Gallery({ images, name, category }: { images: string[]; name: string; category: string | null }) {
  const [current, setCurrent] = useState(0)
  return (
    <div className="lg:sticky lg:top-[106px] lg:self-start">
      <ProductVisual image={images[current] ?? null} name={name} category={category} priority size={900} className="aspect-[4/3] w-full rounded-2xl border border-line" />
      {images.length === 0 && <p className="mt-2 text-[13px] text-steel">Illustration. La configuration exacte figure dans la fiche technique.</p>}
      {images.length > 1 && (
        <ul className="mt-3 grid grid-cols-5 gap-2.5">
          {images.map((image, index) => (
            <li key={image}>
              <button type="button" onClick={() => setCurrent(index)} aria-pressed={index === current} aria-label={`Photo ${index + 1} sur ${images.length}`}
                className="block w-full overflow-hidden rounded-lg border border-line aria-pressed:border-navy aria-pressed:ring-1 aria-pressed:ring-navy">
                <ProductVisual image={image} name="" category={category} size={160} className="aspect-square w-full" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
