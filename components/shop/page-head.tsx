import Link from "next/link"
import type { Category } from "@/lib/catalogue/store"
import { Breadcrumb, type Crumb } from "./breadcrumb"

/** Les familles, sur toutes les pages de la boutique sauf son accueil, qui les présente en grand. */
export function Departments({ categories, current }: { categories: Category[]; current?: string }) {
  return (
    <nav aria-label="Familles de produits" className="border-b border-line">
      <ul className="flex gap-6 overflow-x-auto px-[5.25vw] [scrollbar-width:none] min-[1520px]:mx-auto min-[1520px]:max-w-[1360px] min-[1520px]:px-0 [&::-webkit-scrollbar]:hidden">
        {categories.filter(category => category.count > 0).map(category => (
          <li key={category.id} className="shrink-0">
            <Link href={"/boutique/" + category.slug} aria-current={category.slug === current ? "page" : undefined}
              className="flex min-h-[46px] items-center border-b-2 border-transparent text-[14.5px] text-steel transition-colors hover:text-navy aria-[current=page]:border-navy aria-[current=page]:font-bold aria-[current=page]:text-navy">
              {category.name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

export function PageHead({ crumbs, title, text }: { crumbs: Crumb[]; title: string; text?: string | null }) {
  return (
    <div className="cadre pb-6 pt-5 lg:pb-8 lg:pt-7">
      <Breadcrumb items={crumbs} />
      <h1 className="mt-3 text-[28px] lg:text-[38px]">{title}</h1>
      {text && <p className="mt-2 max-w-[68ch] text-steel">{text}</p>}
    </div>
  )
}
