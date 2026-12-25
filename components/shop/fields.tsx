"use client"

import { useId, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react"

export function Field({ label, optional = false, hint, className, ...input }: { label: string; optional?: boolean; hint?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="etiquette">{label}{optional && <span> (facultatif)</span>}</label>
      <input id={id} required={!optional} aria-describedby={hint ? id + "-aide" : undefined} className="champ h-12" {...input} />
      {hint && <p id={id + "-aide"} className="mt-1 text-[13px] text-steel">{hint}</p>}
    </div>
  )
}

export function TextField({ label, optional = false, ...input }: { label: string; optional?: boolean } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="etiquette">{label}{optional && <span> (facultatif)</span>}</label>
      <textarea id={id} required={!optional} rows={4} className="champ" {...input} />
    </div>
  )
}

/** Champ piège pour les robots, invisible et hors du parcours clavier. */
export const Trap = () => <input type="text" name="website" tabIndex={-1} autoComplete="off" hidden aria-hidden="true" />

export const formText = (data: FormData, name: string) => String(data.get(name) ?? "").trim()
