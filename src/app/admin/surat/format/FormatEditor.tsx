'use client'

import { useState } from 'react'
import { LetterPaper } from '../LetterPaper'
import { FormActions } from '@/components/admin/FormParts'
import type { LetterFormat } from '@/lib/letters/builtin'
import { sampleVars } from '@/lib/letters/render'
import {
  LETTER_KIND_LABELS,
  LETTER_KINDS,
  PAPERS,
  PLACEHOLDER_LABELS,
  PLACEHOLDERS,
} from '@/lib/letters/schema'

/** Formulir ubah format dengan pratinjau hidup di sisinya (data contoh fiktif; tidak dikirim ke mana pun). */
export function FormatEditor({
  format,
  action,
  church,
  logoUrl,
}: {
  format: LetterFormat
  action: (formData: FormData) => void | Promise<void>
  church: { name: string; city: string } | null
  logoUrl: string | null
}) {
  const [title, setTitle] = useState(format.title)
  const [body, setBody] = useState(format.body)
  const [paper, setPaper] = useState(format.paper)
  const [showLogo, setShowLogo] = useState(format.showLogo)
  const [signerTitle, setSignerTitle] = useState(format.signerTitle)

  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <form
        action={action}
        className="form-grid rounded-2xl border border-line bg-surface p-5 shadow-sm md:p-6"
      >
        <input type="hidden" name="id" value={format.id} />
        <label className="flex flex-col gap-1">
          Jenis surat
          <select name="kind" defaultValue={format.kind}>
            {LETTER_KINDS.map((k) => (
              <option key={k} value={k}>
                {LETTER_KIND_LABELS[k]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Nama format
          <input name="name" maxLength={60} defaultValue={format.name} required />
        </label>
        <label className="flex flex-col gap-1">
          Judul surat
          <input
            name="title"
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </label>
        <label className="flex flex-col gap-1">
          Kertas
          <select
            name="paper"
            value={paper}
            onChange={(e) => setPaper(e.target.value as (typeof PAPERS)[number])}
          >
            {PAPERS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Isi surat (baris kosong = paragraf baru)
          <textarea
            name="body"
            maxLength={2000}
            rows={10}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
        </label>
        <p className="text-sm text-muted">
          Penanda yang tersedia:{' '}
          {PLACEHOLDERS.map((p) => `{{${p}}} (${PLACEHOLDER_LABELS[p]})`).join(', ')}.
        </p>
        <label className="flex flex-col gap-1">
          Jabatan penandatangan (boleh dikosongkan)
          <input
            name="signerTitle"
            maxLength={60}
            value={signerTitle}
            onChange={(e) => setSignerTitle(e.target.value)}
          />
        </label>
        <label className="flex min-h-12 items-center gap-2 self-end">
          <input
            type="checkbox"
            name="showLogo"
            checked={showLogo}
            onChange={(e) => setShowLogo(e.target.checked)}
            className="size-6"
          />
          Tampilkan logo gereja
        </label>
        <FormActions submit="Simpan format" cancel="/admin/surat/format" />
      </form>
      <section aria-label="Pratinjau surat" className="flex flex-col gap-2 xl:sticky xl:top-20">
        <p className="text-px14 font-semibold text-muted">Pratinjau (data contoh)</p>
        <LetterPaper
          format={{ title, body, paper, showLogo }}
          vars={sampleVars(church)}
          signer="Nama Penandatangan"
          signerTitle={signerTitle}
          logoUrl={logoUrl}
        />
      </section>
    </div>
  )
}
