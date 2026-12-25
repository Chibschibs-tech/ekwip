import { ChevronRight } from "lucide-react"
import Link from "next/link"
import { jsonLd, site } from "@/lib/site"

export type Crumb = { name: string; href: string }

export function Breadcrumb({ items }: { items: Crumb[] }) {
  const trail = [{ name: "Accueil", href: "/" }, ...items]
  return (
    <>
      <nav aria-label="Fil d’Ariane" className="text-[13px] text-steel">
        <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {trail.map((item, index) => (
            <li key={item.href} className="flex items-center gap-2">
              {index > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              {index < trail.length - 1
                ? <Link href={item.href} className="py-1 hover:text-blue hover:underline">{item.name}</Link>
                : <span aria-current="page" className="line-clamp-1">{item.name}</span>}
            </li>
          ))}
        </ol>
      </nav>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({
        "@type": "BreadcrumbList",
        itemListElement: trail.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: site.origin + (item.href === "/" ? "" : item.href) })),
      }) }} />
    </>
  )
}
