'use client'

import './globals.css'

/** Cadangan terakhir bila kerangka halaman (layout) sendiri gagal: tanpa data, tanpa komponen router, tema bawaan. */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="id" data-theme="pelita" data-size="besar">
      <body className="min-h-screen">
        <main className="mx-auto flex max-w-[26.6667rem] flex-col items-center gap-[1.1111rem] px-[1.1111rem] py-[4rem] text-center">
          <h1 className="text-px28 font-extrabold leading-tight">Situs sedang bermasalah</h1>
          <p className="text-muted">
            Maaf, situs belum bisa ditampilkan. Coba muat ulang sebentar lagi.
          </p>
          <button
            type="button"
            onClick={reset}
            className="press inline-flex min-h-[48px] items-center justify-center rounded-xl bg-primary px-[1.1111rem] font-bold text-on-primary"
          >
            Coba lagi
          </button>
          {/* Router bisa ikut rusak di sini: tautan biasa, bukan <Link>. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a
            href="/"
            className="inline-flex min-h-[48px] items-center font-semibold text-primary underline underline-offset-4"
          >
            Ke beranda
          </a>
        </main>
      </body>
    </html>
  )
}
