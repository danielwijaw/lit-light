import Link from 'next/link'
import { pageWindow, type Paged } from '@/lib/pagination'

/** Ringkasan "Menampilkan 21–40 dari 135" + nomor halaman. Tidak tampil bila daftar kosong; nomor tersembunyi bila satu halaman. */
export function AdminPagination({
  paged,
  href,
  noun = 'data',
}: {
  paged: Paged
  href: (page: number) => string
  noun?: string
}) {
  if (paged.count === 0) return null
  const { page, pages } = paged
  const cell =
    'press-sm inline-flex h-10 min-w-10 items-center justify-center rounded-lg px-3 font-semibold'
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-px15">
      <p className="text-muted">
        Menampilkan {paged.from}–{paged.to} dari {paged.count} {noun}
      </p>
      {pages > 1 && (
        <nav aria-label="Halaman" className="flex items-center gap-1">
          {page > 1 ? (
            <Link href={href(page - 1)} rel="prev" className={`${cell} hover:bg-card`}>
              ‹<span className="sr-only"> Sebelumnya</span>
            </Link>
          ) : (
            <span aria-hidden="true" className={`${cell} opacity-30`}>
              ‹
            </span>
          )}
          {pageWindow(page, pages).map((n, i) =>
            n === null ? (
              <span key={`gap-${i}`} aria-hidden="true" className="px-1 text-muted">
                …
              </span>
            ) : n === page ? (
              <span key={n} aria-current="page" className={`${cell} bg-primary text-on-primary`}>
                {n}
              </span>
            ) : (
              <Link key={n} href={href(n)} className={`${cell} hover:bg-card`}>
                {n}
              </Link>
            ),
          )}
          {page < pages ? (
            <Link href={href(page + 1)} rel="next" className={`${cell} hover:bg-card`}>
              ›<span className="sr-only"> Berikutnya</span>
            </Link>
          ) : (
            <span aria-hidden="true" className={`${cell} opacity-30`}>
              ›
            </span>
          )}
        </nav>
      )}
    </div>
  )
}
