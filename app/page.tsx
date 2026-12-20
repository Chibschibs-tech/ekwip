import { Vitrine, metadataFor } from "@/vitrine/presentation"

export const metadata = metadataFor("accueil")

export default function Page() {
  return <Vitrine id="accueil" />
}
