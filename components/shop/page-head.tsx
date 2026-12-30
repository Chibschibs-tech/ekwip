import { Breadcrumb, type Crumb } from "./breadcrumb"

export function PageHead({ crumbs, title, text }: { crumbs: Crumb[]; title: string; text?: string | null }) {
  return (
    <div className="cadre pb-6 pt-5 lg:pb-8 lg:pt-7">
      <Breadcrumb items={crumbs} />
      <h1 className="mt-3 text-[28px] lg:text-[38px]">{title}</h1>
      {text && <p className="mt-2 max-w-[68ch] text-steel">{text}</p>}
    </div>
  )
}
