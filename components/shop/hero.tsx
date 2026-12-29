"use client"

import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import type { Slide } from "@/lib/catalogue/storefront"
import { SlideView } from "./slide"

/**
 * Slider de l’accueil de la boutique. Sans JavaScript, il se fait défiler au doigt ou à la molette.
 * Défilement automatique : souris seulement, en pause au survol et au clavier, arrêté dès que le visiteur choisit une slide.
 */
export function Hero({ slides }: { slides: Slide[] }) {
  const track = useRef<HTMLUListElement>(null)
  const [current, setCurrent] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [ready, setReady] = useState(false)
  const several = slides.length > 1

  useEffect(() => {
    // Lu après l’affichage : le serveur ne connaît ni la souris ni les réglages du visiteur.
    const frame = requestAnimationFrame(() => {
      setReady(true)
      setPlaying(several && matchMedia("(hover: hover) and (pointer: fine) and (min-width: 1024px)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches)
    })
    return () => cancelAnimationFrame(frame)
  }, [several])

  const show = (index: number) => {
    const list = track.current!
    const target = (index + slides.length) % slides.length
    list.scrollTo({ left: target * list.clientWidth, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
  }
  const choose = (index: number) => { setPlaying(false); show(index) }
  const arrow = "absolute top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white text-navy shadow-[0_4px_18px_#0b203540] hover:bg-[#dceaf6] lg:grid xl:h-12 xl:w-12"

  return (
    <section aria-roledescription="carrousel" aria-label="À la une" className="group/une" data-lecture={playing}>
      <div className="relative">
        <ul ref={track} aria-live={playing ? "off" : "polite"} onPointerDown={() => setPlaying(false)} onWheel={event => { if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) setPlaying(false) }}
          onScroll={event => { const { scrollLeft, clientWidth } = event.currentTarget; setCurrent(Math.min(slides.length - 1, Math.round(scrollLeft / clientWidth))) }}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {slides.map((slide, index) => (
            <li key={slide.id} aria-roledescription="slide" aria-label={`${index + 1} sur ${slides.length}`} inert={ready && index !== current} className="flex w-full shrink-0 snap-start">
              <SlideView slide={slide} priority={index === 0} action={<Link href={slide.link ?? "/boutique"} className="bouton bg-white text-navy hover:bg-[#dceaf6]">{slide.action}</Link>} />
            </li>
          ))}
        </ul>
        {several && <>
          <button type="button" onClick={() => choose(current - 1)} aria-label="Slide précédente" className={arrow + " left-1.5 xl:left-3"}><ChevronLeft className="-ml-0.5 h-6 w-6" aria-hidden="true" /></button>
          <button type="button" onClick={() => choose(current + 1)} aria-label="Slide suivante" className={arrow + " right-1.5 xl:right-3"}><ChevronRight className="ml-0.5 h-6 w-6" aria-hidden="true" /></button>
        </>}
      </div>

      {several && (
        <div className="border-b border-line">
          <div className="cadre flex items-stretch gap-3 lg:gap-7">
            {/* Les titres annoncent chaque slide : personne n’a besoin d’attendre pour savoir ce qui suit. */}
            <ul className="flex min-w-0 flex-1 gap-2 lg:gap-7">
              {slides.map((slide, index) => (
                <li key={slide.id} className="min-w-0 flex-1">
                  <button type="button" onClick={() => choose(index)} aria-current={index === current ? "true" : undefined}
                    className="group/titre block min-h-[44px] w-full py-3 text-left text-[14.5px] text-steel hover:text-navy aria-[current=true]:font-bold aria-[current=true]:text-navy lg:min-h-[62px]">
                    <span aria-hidden="true" className="relative block h-[3px] overflow-hidden rounded-full bg-[#d6e1ec]">
                      {index === current && <span key={playing ? "marche" : "arret"} onAnimationEnd={() => show(current + 1)} className="slide-temps absolute inset-0 origin-left rounded-full bg-navy" />}
                    </span>
                    <span className="mt-2.5 hidden truncate lg:block">{slide.title}</span>
                    <span className="sr-only lg:hidden">{slide.title}</span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => setPlaying(!playing)} aria-label={playing ? "Arrêter le défilement" : "Lancer le défilement"}
              className="hidden w-11 shrink-0 place-items-center text-navy hover:text-blue motion-reduce:!hidden lg:grid">
              {playing ? <Pause className="h-[18px] w-[18px]" aria-hidden="true" /> : <Play className="h-[18px] w-[18px]" aria-hidden="true" />}
            </button>
            <div className="flex shrink-0 items-center lg:hidden">
              <button type="button" onClick={() => choose(current - 1)} aria-label="Slide précédente" className="grid h-11 w-10 place-items-center text-navy"><ChevronLeft className="h-5 w-5" aria-hidden="true" /></button>
              <button type="button" onClick={() => choose(current + 1)} aria-label="Slide suivante" className="grid h-11 w-10 place-items-center text-navy"><ChevronRight className="h-5 w-5" aria-hidden="true" /></button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
