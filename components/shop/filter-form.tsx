"use client"

import { useRouter } from "next/navigation"
import { useRef, useTransition, type FormEvent, type ReactNode } from "react"

/** Formulaire GET classique : il fonctionne sans JavaScript. Avec JavaScript, une liste s’applique dès le choix. */
export function FilterForm({ action, label = "Rechercher et filtrer les produits", children }: { action: string; label?: string; children: ReactNode }) {
  const router = useRouter()
  const form = useRef<HTMLFormElement>(null)
  const [pending, start] = useTransition()

  const apply = () => {
    const query = new URLSearchParams()
    for (const [key, value] of new FormData(form.current!)) if (typeof value === "string" && value.trim()) query.set(key, value.trim())
    if (query.get("tri") === "selection") query.delete("tri")
    const text = query.toString()
    start(() => router.push(action + (text ? "?" + text : ""), { scroll: false }))
  }
  const change = (event: FormEvent<HTMLFormElement>) => {
    const target = event.target as HTMLElement
    if (target instanceof HTMLSelectElement || (target instanceof HTMLInputElement && target.type === "checkbox")) apply()
  }
  return (
    <form ref={form} action={action} method="get" role="search" aria-label={label} aria-busy={pending}
      onChange={change} onSubmit={event => { event.preventDefault(); apply() }}
      className={pending ? "opacity-70 transition-opacity" : "transition-opacity"}>
      {children}
    </form>
  )
}
