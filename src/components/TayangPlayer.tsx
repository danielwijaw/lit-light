'use client'

import { useEffect, useState } from 'react'
import { keyDirection, stepIndex } from '@/lib/weeks/slides'
import type { Slide } from '@/lib/weeks/slides'

const INTERVAL_MS = 12_000

/** Slide layar penuh untuk proyektor: berganti otomatis, panah/klik untuk mengendalikan. */
export function TayangPlayer({ slides }: { slides: Slide[] }) {
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => stepIndex(i, slides.length, 1)), INTERVAL_MS)
    const onKey = (e: KeyboardEvent) => {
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
      className="flex min-h-screen cursor-pointer flex-col items-center justify-center gap-6 bg-board p-12 text-center text-on-board"
      onClick={() => setIndex((i) => stepIndex(i, slides.length, 1))}
      aria-live="polite"
    >
      <p className="text-3xl text-accent">{slide.kicker}</p>
      <h1 className="board-figure text-6xl leading-tight">{slide.title}</h1>
      {slide.lines.map((l) => (
        <p key={l} className="text-4xl">
          {l}
        </p>
      ))}
      <p className="mt-8 text-lg opacity-60">
        {index + 1} / {slides.length}
      </p>
    </main>
  )
}
