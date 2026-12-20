import Link from 'next/link'
import { BTN_SECONDARY } from './ui'

/** Nomor halaman dari query (`?hal=`), dijepit ke 1..total; nilai ngawur jatuh ke halaman 1. */
export function pageFromQuery(raw: string | undefined, total: number): number {
  const n = Number.parseInt(raw ?? '', 10)
  return Number.isFinite(n) ? Math.min(Math.max(n, 1), Math.max(total, 1)) : 1
}

/** Navigasi halaman: Sebelumnya / "Halaman X dari Y" / Berikutnya. Tidak tampil bila hanya satu halaman. */
export function Pagination({
  page,
  total,
  href,
}: {
  page: number
  total: number
  href: (n: number) => string
}) {
  if (total <= 1) return null
  const off = `${BTN_SECONDARY} pointer-events-none opacity-40`
  return (
    <nav aria-label="Halaman" className="flex items-center justify-between gap-2">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={BTN_SECONDARY}>
          ‹ Sebelumnya
        </Link>
      ) : (
        <span aria-disabled="true" className={off}>
          ‹ Sebelumnya
        </span>
      )}
      <p className="text-center text-px15 text-muted">
        Halaman {page} dari {total}
      </p>
      {page < total ? (
        <Link href={href(page + 1)} rel="next" className={BTN_SECONDARY}>
          Berikutnya ›
        </Link>
      ) : (
        <span aria-disabled="true" className={off}>
          Berikutnya ›
        </span>
      )}
    </nav>
  )
}
