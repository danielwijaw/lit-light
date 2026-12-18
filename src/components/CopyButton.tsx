'use client'

import { useState } from 'react'
import { copyToClipboard } from '@/lib/weeks/content'

/** Tombol "Salin" (teks WhatsApp). Clipboard hanya tersedia di konteks aman; bila gagal, teks tetap bisa dipilih manual. */
export function CopyButton({
  text,
  label = 'Salin',
  className = 'min-h-12 rounded-xl bg-primary px-6 text-on-primary',
}: {
  text: string
  label?: string
  className?: string
}) {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle')
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        setState((await copyToClipboard(text, navigator.clipboard)) ? 'done' : 'failed')
      }}
    >
      {state === 'done'
        ? 'Tersalin'
        : state === 'failed'
          ? 'Gagal menyalin — pilih teks manual'
          : label}
    </button>
  )
}
