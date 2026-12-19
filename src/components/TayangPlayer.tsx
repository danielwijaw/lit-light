'use client'

import { useEffect, useState } from 'react'
import { keyDirection, stepIndex } from '@/lib/weeks/slides'
import type { Slide } from '@/lib/weeks/slides'

const INTERVAL_MS = 12_000

/**
 * Slide layar penuh untuk proyektor (kanvas Tayang 1280×720): berganti otomatis, panah/klik untuk mengendalikan.
 * Ukuran dalam vw (px kanvas ÷ 12,8) supaya sama di layar apa pun; tidak ikut pilihan Aa karena bukan halaman baca.
 */
export function TayangPlayer({ churchName, slides }: { churchName: string; slides: Slide[] }) {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => stepIndex(i, slides.length, 1)), INTERVAL_MS)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        void document.documentElement.requestFullscreen?.()
        return
      }
      const dir = keyDirection(e.key)
      if (dir) setIndex((i) => stepIndex(i, slides.length, dir))
    }
    window.addEventListener('keydown', onKey)
    return () => {
      clearInterval(timer)
      window.removeEventListener('keydown', onKey)
    }
  }, [slides.length])

  const slide = slides[index]
  return (
    <main
      data-fullscreen
      className="relative flex min-h-screen cursor-pointer flex-col justify-between overflow-hidden bg-board px-[6.875vw] py-[5vw] text-on-board"
      onClick={() => setIndex((i) => stepIndex(i, slides.length, 1))}
      aria-live="polite"
    >
      <div
        aria-hidden="true"
        className="absolute -right-[4.7vw] -top-[4.7vw] size-[28vw] rounded-full bg-[radial-gradient(circle,var(--color-accent)_0%,transparent_70%)] opacity-20"
      />
      <div className="relative flex items-center justify-between text-[1.72vw] text-board-muted">
        <span className="font-bold text-on-board">{churchName}</span>
        <span>{slide.tag}</span>
      </div>
      <div className="relative flex flex-col gap-[1.4vw]">
        <p className="board-figure text-[7.5vw] text-accent">{slide.kicker}</p>
        <h1 className="text-[5vw] font-extrabold leading-[1.1] text-white">{slide.title}</h1>
        {slide.lines.map((l) => (
          <p key={l} className="text-[2.5vw] text-board-soft">
            {l}
          </p>
        ))}
      </div>
      <div
        className="relative flex items-center gap-[0.8vw]"
        aria-label={`${index + 1} dari ${slides.length}`}
      >
        {slides.map((s, i) => (
          <span
            key={`${s.kicker}-${i}`}
            className={`h-[0.6vw] rounded-full ${i === index ? 'w-[3.4vw] bg-accent' : 'w-[1.1vw] bg-board-muted/50'}`}
          />
        ))}
      </div>
    </main>
  )
}
