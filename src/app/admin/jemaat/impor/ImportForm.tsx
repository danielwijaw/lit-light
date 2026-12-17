'use client'

import { useActionState, useState } from 'react'
import { MAX_CHARS } from '@/lib/members/import'
import { importMembersAction, type ImportState } from './actions'

const INITIAL: ImportState = { status: 'idle' }

/** Tempel atau pilih berkas CSV → Periksa dulu → Impor. Berkas dibaca di peramban; tidak ada unggahan berkas ke server. */
export function ImportForm({ template }: { template: string }) {
  const [state, action, pending] = useActionState(importMembersAction, INITIAL)
  const [text, setText] = useState('')
  const [tooBig, setTooBig] = useState(false)

  async function onFile(file: File | undefined) {
    if (!file) return
    setTooBig(file.size > MAX_CHARS * 4)
    setText(file.size > MAX_CHARS * 4 ? '' : await file.text())
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Pilih berkas CSV</span>
        <input
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => onFile(e.target.files?.[0])}
          className="min-h-12"
        />
      </label>
      {tooBig && (
        <p role="alert">
          Berkas terlalu besar. Pecah menjadi beberapa berkas (maksimal 500 baris).
        </p>
      )}
      <label className="flex flex-col gap-1">
        <span className="font-semibold">…atau tempel isinya di sini</span>
        <textarea
          name="csv"
          rows={10}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={template}
          className="w-full rounded-xl border border-primary/40 bg-card p-3 font-mono text-sm"
        />
      </label>
      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          name="intent"
          value="check"
          disabled={pending}
          className="min-h-12 rounded-xl border border-primary px-6"
        >
          Periksa dulu
        </button>
        <button
          type="submit"
          name="intent"
          value="import"
          disabled={pending}
          className="min-h-12 rounded-xl bg-primary px-8 text-on-primary"
        >
          Impor
        </button>
      </div>

      <div aria-live="polite" className="flex flex-col gap-3">
        {state.status === 'error' && (
          <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
            {state.message}
          </p>
        )}
        {state.status === 'done' && (
          <>
            <p role="status" className="rounded-xl bg-accent/20 p-4">
              {state.imported
                ? `Selesai: ${state.report.created} jemaat ditambahkan.`
                : `Hasil pemeriksaan: ${state.report.created} dari ${state.report.total} baris siap diimpor. Belum ada yang disimpan.`}{' '}
              {state.report.duplicates.length > 0 &&
                `${state.report.duplicates.length} dilewati karena sudah ada (nama dan tanggal lahir sama). `}
              {state.report.errors.length > 0 &&
                `${state.report.errors.length} baris perlu diperbaiki.`}
            </p>
            {state.report.errors.length > 0 && (
              <ul className="flex flex-col gap-1">
                {state.report.errors.map((e) => (
                  <li key={e.line}>
                    Baris {e.line}: {e.messages.join('; ')}
                  </li>
                ))}
              </ul>
            )}
            {state.report.duplicates.length > 0 && (
              <p>Baris yang dilewati: {state.report.duplicates.map((d) => d.line).join(', ')}.</p>
            )}
          </>
        )}
      </div>
    </form>
  )
}
