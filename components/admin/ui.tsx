"use client"

import { X } from "lucide-react"
import { useEffect, useId, useRef, type ReactNode } from "react"
import { cn } from "@/lib/utils"

export function PageTitle({ title, intro, children }: { title: string; intro?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl">{title}</h1>{intro && <p className="mt-1.5 max-w-[70ch] text-steel">{intro}</p>}</div>
      {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
    </div>
  )
}

export function Loading({ error, retry }: { error?: string; retry?: () => void }) {
  if (!error) return <p role="status" className="py-12 text-center text-steel">Chargement…</p>
  return <div role="alert" className="panneau"><p>{error}</p>{retry && <button type="button" onClick={retry} className="bouton bouton-contour mt-4">Réessayer</button>}</div>
}

const tones = {
  wait: "bg-[#fdf1d8] text-[#6b4400]", info: "bg-[#dceaf6] text-[#1b4a78]", good: "bg-[#dcf2e4] text-[#0c5a31]", bad: "bg-[#fbe3e1] text-[#8c1d13]", neutral: "bg-[#e8eef4] text-[#39516a]",
}
export type Tone = keyof typeof tones
export const Badge = ({ tone = "neutral", children }: { tone?: Tone; children: ReactNode }) =>
  <span className={cn("inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-[13px] font-bold", tones[tone])}>{children}</span>

/** Fenêtre native : le clavier, le focus et Échap sont gérés par le navigateur. */
export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])
  return (
    <dialog ref={dialog} aria-labelledby={id} onCancel={event => { event.preventDefault(); onClose() }}
      className={cn("shop m-auto max-h-[92dvh] w-[calc(100vw-24px)] overflow-y-auto rounded-2xl p-0 text-[15px] shadow-2xl backdrop:bg-[#0b2035a6]", wide ? "max-w-4xl" : "max-w-xl")}>
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-line bg-white px-5 py-3">
        <h2 id={id} className="text-xl">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Fermer" className="-mr-2 grid h-11 w-11 place-items-center rounded-lg hover:bg-mist"><X className="h-5 w-5" aria-hidden="true" /></button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  )
}

export function Check({ label, name, defaultChecked, hint }: { label: string; name: string; defaultChecked?: boolean; hint?: string }) {
  return (
    <label className="flex min-h-[44px] cursor-pointer items-start gap-3 py-2">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 h-5 w-5 shrink-0 accent-[#13385c]" />
      <span>{label}{hint && <span className="block text-[13px] text-steel">{hint}</span>}</span>
    </label>
  )
}

export function SelectField({ label, children, className, ...props }: { label: string } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId()
  return <div className={className}><label htmlFor={id} className="etiquette">{label}</label><select id={id} className="champ h-12" {...props}>{children}</select></div>
}

export const TableBox = ({ children }: { children: ReactNode }) => (
  <div className="relative overflow-x-auto rounded-2xl border border-line bg-white">
    <table className="w-full text-left [&_td]:border-t [&_td]:border-line [&_td]:px-4 [&_td]:py-3 [&_th]:whitespace-nowrap [&_th]:px-4 [&_th]:py-3 [&_th]:text-[13px] [&_th]:font-normal [&_th]:text-steel">{children}</table>
  </div>
)

export const formatDate = (value: string, time = false) =>
  new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", ...(time ? { timeStyle: "short" as const } : {}), timeZone: "Africa/Casablanca" }).format(new Date(value))

export const slim = "min-h-[40px] px-3.5 py-2 text-sm"
