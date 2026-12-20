'use client'

import { useState } from 'react'
import { BTN_PRIMARY } from './ui'

const SIZES = [
  ['a4', 'A4', 'Satu lembar penuh'],
  ['a5', 'A5', 'Setengah lembar, hemat kertas'],
] as const

/**
 * Cetak warta: pilih ukuran kertas lalu cetak, satu kelompok. Ukuran mengganti kelas `warta-a4`/`warta-a5`
 * pada halaman (CSS `@page`) dan alamat (`?kertas=`) tanpa memuat ulang, jadi tautan yang dibagikan ikut ukurannya.
 */
export function PrintControl({ initial }: { initial: 'a4' | 'a5' }) {
  const [size, setSize] = useState(initial)
  const choose = (next: 'a4' | 'a5') => {
    setSize(next)
    const page = document.querySelector('[data-warta]')
    page?.classList.remove('warta-a4', 'warta-a5')
    page?.classList.add(`warta-${next}`)
    const url = new URL(window.location.href)
    url.searchParams.set('kertas', next)
    window.history.replaceState(null, '', url)
  }
  return (
    <div className="flex flex-col gap-3 rounded-2xl bg-card p-[1.1111rem] print:hidden">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-bold">Cetak warta</legend>
        <div className="grid grid-cols-2 gap-2">
          {SIZES.map(([value, label, hint]) => (
            <label key={value} className="press-sm relative">
              <input
                type="radio"
                name="kertas"
                value={value}
                checked={size === value}
                onChange={() => choose(value)}
                className="peer sr-only"
              />
              <span className="flex min-h-[56px] flex-col justify-center rounded-xl border-2 border-line bg-surface px-3 py-1 peer-checked:border-primary peer-checked:bg-soft peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
                <span className="font-bold">Kertas {label}</span>
                <span className="text-px13 text-muted">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="button" onClick={() => window.print()} className={`${BTN_PRIMARY} w-full`}>
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M6 14h12v7H6z" />
        </svg>
        Cetak atau simpan PDF
      </button>
    </div>
  )
}
