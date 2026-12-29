"use client"

import { Search } from "lucide-react"
import { useRouter, useSearchParams } from "next/navigation"
import { Suspense, useEffect, useRef, type FormEvent } from "react"

type Props = { className?: string; autoFocus?: boolean; onDone?: () => void }

/** Recherche compacte de l’en-tête. Formulaire GET classique : elle fonctionne aussi sans JavaScript. */
export function ShopSearch(props: Props) {
  return <Suspense fallback={<Form {...props} value="" />}><Current {...props} /></Suspense>
}

/** La recherche en cours reste écrite dans le champ : on la corrige sans la ressaisir. */
function Current(props: Props) {
  return <Form {...props} value={useSearchParams().get("q") ?? ""} />
}

function Form({ className = "", autoFocus = false, onDone, value }: Props & { value: string }) {
  const router = useRouter()
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { input.current!.value = value }, [value])
  useEffect(() => { if (autoFocus) input.current?.focus() }, [autoFocus])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = input.current!.value.trim()
    if (!text) return input.current!.focus()
    router.push("/boutique?" + new URLSearchParams({ q: text }))
    input.current!.blur()
    onDone?.()
  }
  return (
    <form action="/boutique" method="get" role="search" aria-label="Rechercher dans la boutique" onSubmit={submit} className={"relative " + className}>
      <input ref={input} type="search" name="q" defaultValue={value} maxLength={100} required placeholder="Modèle, marque, référence" aria-label="Rechercher un produit" enterKeyHint="search"
        className="h-10 w-full rounded-lg border border-[#b1c3d4] bg-white pl-3.5 pr-11 text-base text-ink placeholder:text-[#5d7388] lg:text-[15px] [&::-webkit-search-cancel-button]:hidden" />
      <button type="submit" aria-label="Rechercher" className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-lg text-navy hover:text-blue"><Search className="h-[19px] w-[19px]" aria-hidden="true" /></button>
    </form>
  )
}
