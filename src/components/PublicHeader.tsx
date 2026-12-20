import Link from 'next/link'
import type { MenuItem } from '@/lib/data/pages'
import { TextSizeControl } from './TextSize'
import { NAV_LINK } from './ui'

/** Tautan tetap di menu: blok beranda yang tidak ada di kanvas dipindah ke sini (D-62). Footer memakai daftar yang sama. */
export const FIXED_LINKS = [
  ['/warta', 'Warta'],
  ['/kalender', 'Kalender'],
  ['/khotbah', 'Khotbah'],
  ['/pengumuman', 'Pengumuman'],
  ['/renungan', 'Renungan'],
  ['/komsel', 'Komsel'],
  ['/notifikasi', 'Notifikasi & pasang aplikasi'],
] as const

/** Ikon pelita (logo bawaan) berwarna tema. */
export function LampMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 128 128" aria-hidden="true">
      <rect width="128" height="128" rx="30" className="fill-soft" />
      <path
        d="M80 18c7 11 15 18 12 30-2 8-8 12-12 12s-10-4-12-12c-3-12 5-19 12-30z"
        className="fill-accent"
      />
      <path
        d="M22 70c6 22 22 32 42 32s30-8 36-20l10-14H70c-4 0-6 2-6 2H22z"
        className="fill-primary"
      />
    </svg>
  )
}

/** Logo gereja: unggahan (dilayani `/media/<id>`) atau lambang pelita bawaan. Teks alternatif kosong: nama gereja ada di sebelahnya. */
export function ChurchLogo({ mediaId, size = 34 }: { mediaId?: string | null; size?: number }) {
  if (!mediaId) return <LampMark size={size} />
  return (
    // eslint-disable-next-line @next/next/no-img-element -- gambar sudah di-encode WebP dan diperkecil di server
    <img
      src={`/media/${mediaId}`}
      alt=""
      width={size}
      height={size}
      className="rounded-[0.5rem] object-cover"
    />
  )
}

/** Satu-satunya header halaman publik (beranda dan halaman jelajah): logo, nama + kota, Aa, menu yang tumbuh dari tombolnya. */
export function PublicHeader({
  churchName,
  city,
  logoMediaId = null,
  menu = [],
}: {
  churchName: string
  city: string
  logoMediaId?: string | null
  menu?: MenuItem[]
}) {
  const link = `${NAV_LINK} px-[0.6667rem] text-primary`
  return (
    <header className="flex items-center justify-between px-[1.1111rem] py-[0.7778rem]">
      <Link href="/" className="flex min-h-[48px] items-center gap-[0.5556rem]">
        <ChurchLogo mediaId={logoMediaId} />
        <span className="text-px16 font-extrabold leading-tight">
          {churchName}
          {city && <span className="block text-px13 font-medium text-muted">{city}</span>}
        </span>
      </Link>
      <div className="flex gap-[0.4444rem]">
        <TextSizeControl />
        <details className="relative">
          <summary
            aria-label="Buka menu"
            className="press flex h-[48px] w-[48px] cursor-pointer list-none items-center justify-center rounded-[0.7778rem] bg-soft text-on-soft [&::-webkit-details-marker]:hidden"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M4 7h16M4 12h16M4 17h10" />
            </svg>
          </summary>
          <nav
            aria-label="Menu situs"
            className="pop [--pop-origin:top_right] absolute right-0 top-14 z-10 flex w-64 flex-col rounded-2xl bg-surface p-[0.4444rem] shadow-lg ring-1 ring-line"
          >
            {FIXED_LINKS.map(([href, label]) => (
              <Link key={href} href={href} className={link}>
                {label}
              </Link>
            ))}
            {menu.map((m) => (
              <Link key={m.slug} href={`/${m.slug}`} className={link}>
                {m.title}
              </Link>
            ))}
          </nav>
        </details>
      </div>
    </header>
  )
}
