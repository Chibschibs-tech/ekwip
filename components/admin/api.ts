"use client"

import { useCallback, useEffect, useState } from "react"

export async function adminFetch<T = unknown>(path: string, options: { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch("/api/admin/" + path, {
      method: options.method ?? "GET", signal: options.signal,
      headers: options.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch (error) {
    if (options.signal?.aborted) throw error
    throw new Error("Connexion au serveur impossible. Rien n’a été modifié.")
  }
  if (response.status === 401) {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- un vrai rechargement efface les données affichées
    window.location.assign("/admin/login?suite=" + encodeURIComponent(window.location.pathname))
    throw new Error("Votre session a expiré.")
  }
  const result = await response.json().catch(() => null)
  if (!response.ok) throw new Error(result?.error ?? (response.status === 413 ? "Envoi trop volumineux : réduisez les images." : "L’opération a échoué."))
  return result as T
}

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : "L’opération a échoué.")

export function useAdminData<T>(path: string) {
  const [state, setState] = useState<{ data: T | null; error: string }>({ data: null, error: "" })
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    adminFetch<T>(path, { signal: controller.signal })
      .then(data => setState({ data, error: "" }))
      .catch(error => { if (!controller.signal.aborted) setState(previous => ({ ...previous, error: messageOf(error) })) })
    return () => controller.abort()
  }, [path, version])
  const reload = useCallback(() => setVersion(value => value + 1), [])
  const setData = useCallback((update: (data: T) => T) => setState(previous => (previous.data === null ? previous : { ...previous, data: update(previous.data) })), [])
  return { ...state, reload, setData }
}
