'use client'

import Link from 'next/link'
import { StatusPage } from '@/components/StatusPage'
import { BTN_PRIMARY, BTN_SECONDARY } from '@/components/ui'

/** Galat tak terduga di dalam halaman mana pun: pesan teknis tidak pernah ditampilkan, hanya kode untuk pengurus. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <StatusPage
      title="Ada yang tidak berjalan"
      actions={
        <>
          <button type="button" onClick={reset} className={BTN_PRIMARY}>
            Coba lagi
          </button>
          <Link href="/" className={BTN_SECONDARY}>
            Ke beranda
          </Link>
        </>
      }
    >
      Maaf, halaman ini belum bisa ditampilkan. Coba muat ulang sebentar lagi. Bila terus begini,
      kabari pengurus gereja
      {error.digest ? ` dan sebutkan kode ${error.digest}` : ''}.
    </StatusPage>
  )
}
