import type { ReactNode } from "react"

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center p-5">
      <div className="panneau w-full max-w-md">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/logo-ekwip.webp" alt="Ekwip" width={115} height={36} className="h-auto w-[104px]" />
        <h1 className="mt-6 text-3xl">{title}</h1>
        {children}
      </div>
    </main>
  )
}
