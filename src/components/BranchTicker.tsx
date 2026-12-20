'use client'

import { useEffect, useRef, useState } from 'react'

/** Teks dianggap kepotong bila lebarnya melebihi kotak (selisih <1px diabaikan). */
export const overflows = (textWidth: number, boxWidth: number) => textWidth - boxWidth > 1

/**
 * Nama cabang pada satu baris. Muat → diam apa adanya; kepotong → berjalan pelan (hanya bila gerak tidak dikurangi,
 * selain itu dipotong titik-titik). Pengukuran memakai salinan tak terlihat agar tidak ikut animasi.
 */
export function BranchTicker({ names }: { names: string[] }) {
  const text = names.join('  •  ')
  const box = useRef<HTMLSpanElement>(null)
  const probe = useRef<HTMLSpanElement>(null)
  const [run, setRun] = useState(false)

  useEffect(() => {
    const measure = () => {
      if (box.current && probe.current)
        setRun(overflows(probe.current.offsetWidth, box.current.clientWidth))
    }
    measure()
    const ro = new ResizeObserver(measure)
    if (box.current) ro.observe(box.current)
    return () => ro.disconnect()
  }, [text])

  return (
    <span
      ref={box}
      className="marquee relative min-w-0 flex-1 overflow-hidden whitespace-nowrap text-px15 font-normal text-muted"
    >
      <span
        ref={probe}
        aria-hidden="true"
        className="pointer-events-none invisible absolute left-0 top-0 whitespace-nowrap"
      >
        {text}
      </span>
      {run ? (
        <span className="marquee-track flex w-max gap-[2rem] motion-reduce:w-auto">
          <span className="marquee-item min-w-0 motion-reduce:truncate">{text}</span>
          <span aria-hidden="true" className="marquee-item motion-reduce:hidden">
            {text}
          </span>
        </span>
      ) : (
        <span className="block truncate text-right">{text}</span>
      )}
    </span>
  )
}
