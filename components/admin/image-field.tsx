"use client"

import { ArrowLeft, Trash2, Upload } from "lucide-react"
import { useId, useState } from "react"
import { useNotice } from "./notice"
import { slim } from "./ui"

/** Réduit la photo dans le navigateur avant l’envoi : environ 100 Ko au lieu de plusieurs mégaoctets. */
export async function shrinkImage(file: File, size: number): Promise<string> {
  if (!/^image\/(png|jpeg|webp|avif|gif)$/.test(file.type)) throw new Error("Formats acceptés : JPG, PNG, WebP.")
  const bitmap = await createImageBitmap(file).catch(() => { throw new Error("Cette image ne peut pas être lue.") })
  const ratio = Math.min(1, size / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement("canvas")
  canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
  canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
  const context = canvas.getContext("2d")!
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  for (const quality of [0.84, 0.7, 0.55]) {
    let data = canvas.toDataURL("image/webp", quality)
    if (!data.startsWith("data:image/webp")) {
      // Safari n’écrit pas de WebP. En JPEG, un détourage transparent deviendrait noir : fond blanc dessous.
      context.globalCompositeOperation = "destination-over"
      context.fillStyle = "#ffffff"
      context.fillRect(0, 0, canvas.width, canvas.height)
      data = canvas.toDataURL("image/jpeg", quality)
    }
    if (data.length < 420_000) return data
  }
  throw new Error("Image trop lourde, même réduite. Choisissez un fichier plus simple.")
}

export function ImageField({ label, value, onChange, max = 1, size = 1000, hint }: {
  label: string; value: string[]; onChange: (images: string[]) => void; max?: number; size?: number; hint?: string
}) {
  const id = useId()
  const notice = useNotice()
  const [busy, setBusy] = useState(false)
  const [address, setAddress] = useState("")

  async function upload(files: FileList | null) {
    if (!files?.length) return
    setBusy(true)
    try {
      const added = await Promise.all([...files].slice(0, max === 1 ? 1 : max - value.length).map(file => shrinkImage(file, size)))
      onChange(max === 1 ? added : [...value, ...added].slice(0, max))
    } catch (error) { notice(error instanceof Error ? error.message : "Image refusée.", true) }
    setBusy(false)
  }
  function addAddress() {
    const url = address.trim()
    if (!/^(https:\/\/|\/(?!\/))\S+$/.test(url)) return notice("L’adresse doit commencer par https:// ou par /.", true)
    onChange(max === 1 ? [url] : [...value, url].slice(0, max))
    setAddress("")
  }

  return (
    <fieldset>
      <legend className="etiquette">{label}</legend>
      {value.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-3">
          {value.map((image, index) => (
            <li key={image.slice(0, 200) + index} className="relative w-[116px] rounded-xl border border-line bg-white p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt={`${label} ${index + 1}`} className="h-[88px] w-full object-contain" />
              <div className="mt-1 flex items-center justify-between">
                {index > 0 ? <button type="button" aria-label={`Avancer l’image ${index + 1}`} className="grid h-9 w-9 place-items-center rounded-lg hover:bg-mist"
                  onClick={() => { const next = [...value]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; onChange(next) }}><ArrowLeft className="h-4 w-4" aria-hidden="true" /></button>
                  : <span className="pl-1 text-xs text-steel">{max > 1 ? "Principale" : ""}</span>}
                <button type="button" aria-label={`Supprimer l’image ${index + 1}`} onClick={() => onChange(value.filter((_, i) => i !== index))} className="grid h-9 w-9 place-items-center rounded-lg text-red-800 hover:bg-mist"><Trash2 className="h-4 w-4" aria-hidden="true" /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {(max === 1 || value.length < max) && (
        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor={id} className={"bouton bouton-contour cursor-pointer focus-within:outline focus-within:outline-[3px] focus-within:outline-[#528cc6] " + slim}>
            <Upload className="h-4 w-4" aria-hidden="true" />{busy ? "Préparation…" : value.length && max === 1 ? "Remplacer" : "Choisir une image"}
            <input id={id} type="file" accept="image/png,image/jpeg,image/webp,image/avif" multiple={max > 1} disabled={busy} className="sr-only" onChange={event => { void upload(event.target.files); event.target.value = "" }} />
          </label>
          <input type="text" value={address} onChange={event => setAddress(event.target.value)} aria-label="Adresse d’une image" placeholder="ou une adresse https://…"
            onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); addAddress() } }} className="champ h-10 min-w-[180px] flex-1 text-sm" />
          {address && <button type="button" onClick={addAddress} className={"bouton bouton-contour " + slim}>Ajouter</button>}
        </div>
      )}
      {hint && <p className="mt-2 text-[13px] text-steel">{hint}</p>}
    </fieldset>
  )
}
