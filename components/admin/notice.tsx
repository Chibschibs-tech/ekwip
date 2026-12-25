"use client"

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react"

type Notice = { text: string; error: boolean } | null
const Context = createContext<(text: string, error?: boolean) => void>(() => {})
export const useNotice = () => useContext(Context)

export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notice, setNotice] = useState<Notice>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const show = useCallback((text: string, error = false) => {
    clearTimeout(timer.current)
    setNotice({ text, error })
    timer.current = setTimeout(() => setNotice(null), error ? 9000 : 4000)
  }, [])
  return (
    <Context.Provider value={show}>
      {children}
      <div aria-live="assertive" className="fixed inset-x-4 bottom-4 z-50 sm:left-auto sm:w-[400px]">
        {notice && (
          <div className={`flex items-start justify-between gap-3 rounded-xl p-4 text-white shadow-xl ${notice.error ? "bg-red-800" : "bg-navy"}`}>
            <p>{notice.text}</p><button type="button" onClick={() => setNotice(null)} className="shrink-0 underline underline-offset-4">Fermer</button>
          </div>
        )}
      </div>
    </Context.Provider>
  )
}
