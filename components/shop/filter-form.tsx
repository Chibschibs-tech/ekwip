"use client"

import { useRouter } from "next/navigation"
import { useEffect, useRef, useTransition, type ComponentProps, type FormEvent, type ReactNode } from "react"
import { address, listAddress } from "@/lib/catalogue/address"

/** Formulaire GET classique : il fonctionne sans JavaScript. Avec JavaScript, une case ou une liste s’applique dès le choix. */
export function FilterForm({ action, label = "Rechercher et filtrer les produits", children }: { action: string; label?: string; children: ReactNode }) {
  const router = useRouter()
  const form = useRef<HTMLFormElement>(null)
  const [pending, start] = useTransition()

  const apply = () => {
    const entries = [...new FormData(form.current!)].filter((entry): entry is [string, string] => typeof entry[1] === "string")
    start(() => router.push(listAddress(action, address(entries)), { scroll: false }))
  }
  const change = (event: FormEvent<HTMLFormElement>) => {
    const target = event.target as HTMLElement
    if (target instanceof HTMLSelectElement || (target instanceof HTMLInputElement && target.type === "checkbox")) apply()
  }
  return (
    <form ref={form} action={action} method="get" aria-label={label} aria-busy={pending} data-pending={pending} autoComplete="off"
      onChange={change} onSubmit={event => { event.preventDefault(); apply() }} className="group/liste">
      {children}
    </form>
  )
}

/**
 * Champs dont la valeur suit l’adresse : retour arrière, filtre retiré, « Effacer les filtres ».
 * Le reste du temps, le navigateur les gère seul, et le formulaire marche sans JavaScript.
 */
export function FilterCheck({ checked, ...props }: { checked: boolean } & Omit<ComponentProps<"input">, "checked" | "type">) {
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { input.current!.checked = checked }, [checked])
  return <input ref={input} type="checkbox" defaultChecked={checked} {...props} />
}

export function FilterField({ value, ...props }: { value: string } & Omit<ComponentProps<"input">, "value">) {
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { input.current!.value = value }, [value])
  return <input ref={input} defaultValue={value} {...props} />
}

export function FilterSelect({ value, ...props }: { value: string } & Omit<ComponentProps<"select">, "value">) {
  const select = useRef<HTMLSelectElement>(null)
  useEffect(() => { select.current!.value = value }, [value])
  return <select ref={select} defaultValue={value} {...props} />
}
