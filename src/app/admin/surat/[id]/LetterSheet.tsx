'use client'

import { useState } from 'react'
import { PrintButton } from '@/components/PrintButton'
import type { LetterFormat } from '@/lib/letters/builtin'
import {
  emptyPlaceholders,
  fillTemplate,
  formatLongDate,
  paragraphs,
  type LetterVars,
} from '@/lib/letters/render'
import { PLACEHOLDER_LABELS } from '@/lib/letters/schema'

const field = 'min-h-12 rounded-xl border border-primary/40 bg-card px-3'

/**
 * Surat siap cetak. Penandatangan dan tanggal surat diisi di sini (di peramban, tidak dikirim ke server dan tidak
 * masuk URL); data jemaat datang dari server sebagai prop. Kontrol disembunyikan saat cetak.
 */
export function LetterSheet({
  formats,
  vars,
  today,
  logoUrl,
}: {
  formats: LetterFormat[]
  vars: Omit<LetterVars, 'tanggal_surat'>
  today: string
  logoUrl: string | null
}) {
  const [formatId, setFormatId] = useState(formats[0]!.id)
  const [date, setDate] = useState(today)
  const [signer, setSigner] = useState('')
  const [signerTitle, setSignerTitle] = useState<string | null>(null)
  const format = formats.find((f) => f.id === formatId) ?? formats[0]!
  const all: LetterVars = { ...vars, tanggal_surat: formatLongDate(date) }
  const missing = emptyPlaceholders(`${format.title} ${format.body}`, all)
  const title = signerTitle ?? format.signerTitle

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 print:hidden">
        <label className="flex flex-col gap-1">
          Format
          <select
            className={field}
            value={format.id}
            onChange={(e) => {
              setFormatId(e.target.value)
              setSignerTitle(null)
            }}
          >
            {formats.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.paper})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Tanggal surat
          <input
            className={field}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1">
          Nama penandatangan
          <input
            className={field}
            maxLength={80}
            value={signer}
            onChange={(e) => setSigner(e.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1">
          Jabatan
          <input
            className={field}
            maxLength={60}
            value={title}
            onChange={(e) => setSignerTitle(e.target.value)}
          />
        </label>
        {missing.length > 0 && (
          <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
            Data belum terisi untuk surat ini:{' '}
            {missing.map((k) => PLACEHOLDER_LABELS[k]).join(', ')}. Lengkapi di data jemaat dulu,
            atau pilih format lain.
          </p>
        )}
        <PrintButton />
      </div>

      <article
        data-letter
        className={`letter letter-${format.paper.toLowerCase()} mx-auto flex w-full flex-col items-center gap-6 bg-white p-10 text-center text-black`}
      >
        {format.showLogo && logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- berkas dilayani rute /media sendiri
          <img src={logoUrl} alt="" width={72} height={72} className="size-[72px] object-contain" />
        )}
        <header>
          <p className="text-lg font-semibold">{vars.gereja}</p>
          {vars.kota && <p>{vars.kota}</p>}
        </header>
        <h2 className="text-2xl font-bold uppercase tracking-wide">
          {fillTemplate(format.title, all)}
        </h2>
        <div className="flex flex-col gap-4">
          {paragraphs(fillTemplate(format.body, all)).map((p, i) => (
            <p key={i} className="whitespace-pre-line text-lg">
              {p}
            </p>
          ))}
        </div>
        <footer className="mt-8 flex flex-col items-center gap-1 self-end text-center">
          <p>
            {vars.kota ? `${vars.kota}, ` : ''}
            {all.tanggal_surat}
          </p>
          {title && <p>{title}</p>}
          <p className="mt-16 min-w-48 border-t border-black pt-1">{signer || '\u00a0'}</p>
        </footer>
      </article>
    </div>
  )
}
