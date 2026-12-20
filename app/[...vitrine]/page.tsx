import { notFound } from "next/navigation"
import { paths } from "@/vitrine/navigation.mjs"
import { Vitrine, metadataFor, type Section } from "@/vitrine/presentation"

const dedicated = new Set(["accueil", "rento", "contact"])
const entries = (Object.keys(paths) as Section[]).filter(key => !dedicated.has(key))
type Props = { params: Promise<{ vitrine: string[] }> }

export const dynamicParams = false

export function generateStaticParams() {
  return entries.map(key => ({ vitrine: paths[key].slice(1).split("/") }))
}

async function resolveSection({ params }: Props) {
  const { vitrine } = await params
  const id = entries.find(key => paths[key] === "/" + vitrine.join("/"))
  if (!id) notFound()
  return id
}

export async function generateMetadata(props: Props) {
  return metadataFor(await resolveSection(props))
}

export default async function Page(props: Props) {
  return <Vitrine id={await resolveSection(props)} />
}
