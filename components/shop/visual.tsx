import {
  AppWindow, Backpack, BatteryCharging, Camera, Cpu, Droplets, HardDrive, Headphones, Keyboard, Laptop, Monitor, Mouse, Network, Package, PcCase, Printer,
  Projector, ScanLine, Server, Smartphone, Speaker, TabletSmartphone, Tv, Usb, type LucideIcon,
} from "lucide-react"
import { cn } from "@/lib/utils"

const ICONS: [RegExp, LucideIcon][] = [
  // Catégories du classement proposé (data/classement.json)
  [/toner|encre/i, Droplets], [/scanner/i, ScanLine], [/vid[ée]oproj/i, Projector], [/clavier|souris/i, Keyboard], [/sacoche|\bsacs?\b/i, Backpack],
  [/station.{0,3}d.accueil|adaptateur/i, Usb], [/tablette/i, TabletSmartphone], [/composant/i, Cpu], [/visioconf/i, Headphones],
  [/portable|laptop/i, Laptop], [/bureau|desktop|station/i, PcCase], [/impr/i, Printer], [/[ée]cran|moniteur/i, Monitor],
  [/serveur/i, Server], [/r[ée]seau/i, Network], [/logiciel/i, AppWindow], [/onduleur/i, BatteryCharging], [/stockage/i, HardDrive],
  [/smartphone|iphone|t[ée]l[ée]phon/i, Smartphone], [/casque|[ée]couteur/i, Headphones], [/t[ée]l[ée]vision|multim/i, Tv],
  [/enceinte|mixage|micro/i, Speaker], [/cam[ée]ra|photo/i, Camera], [/accessoire/i, Mouse],
]

// Le fichier du fournisseur range des claviers et des sacoches parmi les ordinateurs : le nom prime alors sur la catégorie.
const BY_NAME: [RegExp, LucideIcon][] = [
  [/\b(sac|sacoche|backpack|back pack|briefcase|bag|sleeve|housse|topload\w*|toploader|cartable)\b/i, Backpack],
  [/\b(casque|headset|[ée]couteurs?|headphones?|earbuds)\b/i, Headphones], [/\bwebcam\b/i, Camera],
  [/\b(clavier|souris|mouse|keyboard|dock\w*|adapt\w*|c[âa]ble|chargeur|charger|stylet|stylus)\b/i, Mouse],
]

export function CategoryIcon({ category, name, className }: { category: string | null | undefined; name?: string; className?: string }) {
  const accessory = !/ultra|core|ryzen|celeron|ddr\d/i.test(name ?? "") && BY_NAME.find(([pattern]) => pattern.test(name ?? ""))
  const Icon = (accessory || ICONS.find(([pattern]) => pattern.test(category ?? "")))?.[1] ?? Package
  // L’épaisseur du trait reste la même quelle que soit la taille affichée.
  return <Icon aria-hidden="true" strokeWidth={1.8} className={cn("[&_*]:[vector-effect:non-scaling-stroke]", className)} />
}

const MAKER_PHOTO = /^\/media\/(?:fiche|photo)\/[0-9a-f-]{36}\/0$/
/** Une photo de fabricant existe aussi en 480 px : assez pour une carte ou une vignette, quatre fois plus légère. */
const sized = (image: string, size: number) => (size <= 480 && MAKER_PHOTO.test(image) ? image.slice(0, -1) + "1" : image)

/** Photo du produit, ou illustration de sa catégorie tant qu’aucune photo n’a été ajoutée. */
export function ProductVisual({ image, name, category, className, priority = false, size = 480 }: {
  image: string | null; name: string; category: string | null | undefined; className?: string; priority?: boolean; size?: number
}) {
  if (image) {
    return (
      <span className={cn("flex items-center justify-center overflow-hidden bg-white", className)}>
        {/* Les photos viennent de la base ou d’adresses saisies dans l’administration : pas d’optimisation à la volée. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={sized(image, size)} alt={name} width={size} height={size} loading={priority ? "eager" : "lazy"} decoding="async"
          fetchPriority={priority ? "high" : undefined} className="h-full w-full object-contain p-[6%]" />
      </span>
    )
  }
  return (
    <span aria-hidden="true" className={cn("relative flex items-center justify-center overflow-hidden bg-[linear-gradient(135deg,#fbfcfe,#e4eef7)]", className)}>
      <span className="absolute inset-0 bg-[radial-gradient(#4a759b38_0.85px,transparent_1px)] [background-size:15px_15px] [mask-image:linear-gradient(120deg,transparent_35%,#000)]" />
      <CategoryIcon category={category} name={name} className="relative h-[38%] w-[38%] text-[#3f77a8]" />
    </span>
  )
}
