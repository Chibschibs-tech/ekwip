import Image from "next/image"
// Keep the existing published selection; never turn the client directory into public references.
const clientLogos = [
  {name:"Cambiste",src:"/images/clients-logo/cambiste-logo-dark.png"},
  {name:"DOFactory",src:"/images/clients-logo/dofactory.jpg"},
  {name:"YouPack",src:"/images/clients-logo/logo-youpack-site-2048x444.png"},
  {name:"Ocura Consulting",src:"/images/clients-logo/ocura22consuting_cover_e2147483647vbetatxSLpw.png"},
  {name:"Valkima",src:"/images/clients-logo/valkima.png"},
]
export function ClientLogoSlider(){return <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-5 items-center">{clientLogos.map(logo=><div key={logo.name} className="flex h-20 items-center justify-center p-4"><Image src={logo.src} alt={logo.name} width={120} height={60} className="object-contain max-h-12 w-auto grayscale"/></div>)}</div>}
