'use client'

import { useState } from 'react'
import { PrintButton } from '@/components/PrintButton'
import type { LetterFormat } from '@/lib/letters/builtin'
import { emptyPlaceholders, formatLongDate, type LetterVars } from '@/lib/letters/render'
import { PLACEHOLDER_LABELS } from '@/lib/letters/schema'
import { LetterPaper } from '../LetterPaper'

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
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(18rem,22rem)_1fr] print:block">
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm print:hidden">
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
          <p
            role="alert"
            className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-red-900"
          >
            Data belum terisi untuk surat ini:{' '}
            {missing.map((k) => PLACEHOLDER_LABELS[k]).join(', ')}. Lengkapi di data jemaat dulu,
            atau pilih format lain.
          </p>
        )}
        <PrintButton />
      </div>

      <LetterPaper
        format={format}
        vars={all}
        signer={signer}
        signerTitle={title}
        logoUrl={logoUrl}
      />
    </div>
  )
}
