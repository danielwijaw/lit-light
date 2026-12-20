import Link from 'next/link'
import type { ReactNode } from 'react'
import { BTN_PRIMARY } from '@/components/ui'
import { Icon } from './icons'

/**
 * Bahasa tampilan area pengurus (design.md §4c). Semua halaman /admin memakai:
 * `AdminPage` (judul, tindakan, kembali) → `Panel` (kartu isi) → `DataTable`/form. Pesan lewat `Flash`/`Notice`.
 */
const WIDTH = { narrow: 'max-w-5xl', wide: 'max-w-[100rem]' } as const

export function AdminPage({
  title,
  description,
  actions,
  back,
  width = 'wide',
  children,
}: {
  title: string
  description?: ReactNode
  /** Tombol di kanan judul (aksi utama paling kanan). */
  actions?: ReactNode
  /** Halaman anak: tautan kembali ke induknya. */
  back?: { href: string; label: string }
  width?: keyof typeof WIDTH
  children: ReactNode
}) {
  return (
    <main
      className={`mx-auto flex w-full ${WIDTH[width]} flex-col gap-6 px-4 py-6 md:px-8 md:py-8`}
    >
      <header className="flex flex-col gap-3">
        {back && (
          <Link
            href={back.href}
            className="press-sm inline-flex min-h-[40px] items-center gap-1 self-start text-px15 font-semibold text-muted hover:text-ink"
          >
            <Icon name="back" size={16} />
            {back.label}
          </Link>
        )}
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div className="min-w-0">
            <h1 className="text-px28 font-extrabold leading-tight tracking-tight">{title}</h1>
            {description && <p className="mt-1 max-w-2xl text-muted">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </header>
      {children}
    </main>
  )
}

/** Kartu isi: judul + (opsional) deskripsi dan tindakan, lalu isi. `flush` = isi tanpa bantalan (untuk tabel). */
export function Panel({
  title,
  description,
  actions,
  flush = false,
  id,
  children,
}: {
  title?: string
  description?: ReactNode
  actions?: ReactNode
  flush?: boolean
  id?: string
  children: ReactNode
}) {
  return (
    <section
      aria-labelledby={title ? (id ?? undefined) : undefined}
      className="rounded-2xl border border-line bg-surface shadow-sm"
    >
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            {title && (
              <h2 id={id} className="text-px19 font-extrabold leading-tight">
                {title}
              </h2>
            )}
            {description && <p className="mt-0.5 text-px15 text-muted">{description}</p>}
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={flush ? '' : 'flex flex-col gap-4 p-5'}>{children}</div>
    </section>
  )
}

const NOTICE = {
  ok: 'border-green-300 bg-green-50 text-green-900',
  error: 'border-red-300 bg-red-50 text-red-900',
  warn: 'border-amber-300 bg-amber-50 text-amber-900',
  info: 'border-line bg-soft text-on-soft',
} as const

/** Pesan satu baris di atas isi. `error` memakai role=alert (dibacakan segera), lainnya role=status. */
export function Notice({
  kind = 'info',
  children,
}: {
  kind?: keyof typeof NOTICE
  children: ReactNode
}) {
  return (
    <p
      role={kind === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 ${NOTICE[kind]}`}
    >
      {children}
    </p>
  )
}

/** Pesan hasil aksi dari query `?ok=` / `?galat=` dengan kamus pesan per halaman; kode tak dikenal → pesan umum. */
export function Flash({
  ok,
  galat,
  okMap = {},
  galatMap = {},
}: {
  ok?: string
  galat?: string
  okMap?: Record<string, string>
  galatMap?: Record<string, string>
}) {
  return (
    <>
      {ok && <Notice kind="ok">{okMap[ok] ?? okMap.default ?? 'Tersimpan.'}</Notice>}
      {galat && <Notice kind="error">{galatMap[galat] ?? 'Terjadi kesalahan.'}</Notice>}
    </>
  )
}

/** Peran belum diizinkan: pesan tenang di dalam kerangka yang sama, bukan halaman kosong. */
export function NoAccess({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <AdminPage title={title} width="narrow">
      <Notice kind="warn">{children ?? 'Peran Anda belum diizinkan membuka halaman ini.'}</Notice>
    </AdminPage>
  )
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string
  children?: ReactNode
  action?: { href: string; label: string }
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
      <p className="text-px19 font-extrabold">{title}</p>
      {children && <p className="max-w-md text-muted">{children}</p>}
      {action && (
        <Link href={action.href} className={`${BTN_PRIMARY} mt-2`}>
          {action.label}
        </Link>
      )}
    </div>
  )
}

const BADGE = {
  neutral: 'bg-soft text-on-soft',
  ok: 'bg-green-100 text-green-900',
  warn: 'bg-amber-100 text-amber-900',
  danger: 'bg-red-100 text-red-900',
} as const

/** Penanda status singkat (selalu berteks, tidak mengandalkan warna saja). */
export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: keyof typeof BADGE
  children: ReactNode
}) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-px13 font-bold ${BADGE[tone]}`}
    >
      {children}
    </span>
  )
}
