'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import {
  announceTextSize,
  applyTextSize,
  churchDefaultSize,
  DEFAULT_TEXT_SIZE,
  readTextSize,
  saveTextSize,
  subscribeTextSize,
  TEXT_SIZE_LABELS,
  TEXT_SIZES,
  type TextSize,
} from '@/lib/text-size'

const GLYPH: Record<TextSize, string> = {
  normal: 'text-[15px] font-bold',
  besar: 'text-[19px] font-bold',
  'sangat-besar': 'text-[23px] font-extrabold',
}

/** Tombol "Aa" di header (kanvas BerandaA): membuka pilihan Normal/Besar/Sangat besar; dipakai seluruh situs publik. */
export function TextSizeControl({ inline = false }: { inline?: boolean }) {
  const size = useSyncExternalStore(
    (cb) => subscribeTextSize(window, cb),
    () => readTextSize(localStorage, churchDefaultSize(document.documentElement)),
    () => DEFAULT_TEXT_SIZE,
  )
  const [open, setOpen] = useState(false)

  useEffect(() => {
    applyTextSize(document.documentElement, size)
  }, [size])

  function pick(next: TextSize) {
    saveTextSize(localStorage, next)
    announceTextSize(window)
  }

  const group = (
    <div
      role="group"
      aria-label="Ukuran huruf"
      className={
        inline
          ? 'flex gap-1 rounded-[14px] bg-soft p-1'
          : 'absolute right-0 top-14 z-10 flex gap-1 rounded-[14px] bg-soft p-1 shadow-lg'
      }
    >
      {TEXT_SIZES.map((s) => (
        <button
          key={s}
          type="button"
          aria-pressed={size === s}
          aria-label={TEXT_SIZE_LABELS[s]}
          onClick={() => pick(s)}
          className={`h-11 w-11 rounded-[10px] ${GLYPH[s]} ${size === s ? 'bg-primary text-on-primary' : 'text-ink'}`}
        >
          A
        </button>
      ))}
    </div>
  )
  if (inline) return group

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Ukuran huruf"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-soft font-bold text-ink"
      >
        Aa
      </button>
      {open && group}
    </div>
  )
}
