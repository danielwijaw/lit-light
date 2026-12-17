import Link from 'next/link'
import type { MenuItem } from '@/lib/data/pages'
import { SiteNav } from './SiteNav'
import { jam, sundayLabel, type WeekContent } from '@/lib/weeks/content'

type ServiceTime = { dayOfWeek: number; startTime: string; label: string }
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

const KIND_LABEL = { umum: 'Pengumuman', sukacita: 'Sukacita', dukacita: 'Dukacita' } as const

/**
 * Beranda "Minggu Ini", arah A "Papan" (docs/design.md §5a). Murni presentasi: data masuk lewat props
 * supaya mudah dites dan bisa dipakai ulang untuk pratinjau pengurus.
 */
export function MingguIni(props: {
  churchName: string
  tagline: string
  startsOn: string
  week: WeekContent | null
  routine: ServiceTime[]
  menu?: MenuItem[]
  devotional?: { id: string; title: string; verseRef: string } | null
  sermon?: { id: string; title: string } | null
  announcements?: { id: string; kind: string; title: string }[]
  roster?: { roleName: string; names: string[] }[]
}) {
  const {
    churchName,
    tagline,
    startsOn,
    week,
    routine,
    menu = [],
    devotional = null,
    announcements = [],
    sermon = null,
    roster = [],
  } = props

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-8 px-4 py-6">
      <header>
        <p className="text-lg font-semibold text-primary">{churchName}</p>
        {tagline && <p className="text-sm opacity-80">{tagline}</p>}
        <SiteNav menu={menu} />
      </header>

      <main className="flex flex-col gap-8">
        <section
          aria-labelledby="papan"
          className="board-flip rounded-2xl bg-board p-5 text-on-board shadow-sm"
        >
          <h1 id="papan" className="text-2xl font-bold">
            {sundayLabel(startsOn)}
          </h1>
          {week?.liturgicalName && <p className="mt-1 text-on-board/90">{week.liturgicalName}</p>}

          {week ? (
            <div className="mt-4 flex flex-col gap-5">
              {week.services.map((s) => (
                <article
                  key={`${s.label}-${s.time}`}
                  aria-label={s.label}
                  className="flex flex-col gap-1"
                >
                  <p className="flex items-baseline gap-3">
                    <span className="board-figure text-4xl text-accent">{jam(s.time)}</span>
                    <span className="text-lg font-semibold">{s.label}</span>
                  </p>
                  {s.theme && <p className="text-lg">{s.theme}</p>}
                  {(s.scriptureRef || s.preacher) && (
                    <p className="opacity-90">
                      {[s.scriptureRef, s.preacher].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  {s.songs.length > 0 && (
                    <p className="opacity-90">
                      <span className="font-semibold">Lagu:</span> {s.songs.join(', ')}
                    </p>
                  )}
                  {s.livestreamUrl && (
                    <a
                      href={s.livestreamUrl}
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex min-h-12 items-center self-start rounded-xl bg-accent px-5 font-semibold text-ink"
                    >
                      Ikut dari rumah
                    </a>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-2">
              <p className="font-semibold">Jadwal ibadah rutin</p>
              <ul className="flex flex-col gap-1">
                {routine.map((t) => (
                  <li key={`${t.dayOfWeek}-${t.startTime}`} className="flex items-baseline gap-3">
                    <span className="board-figure text-2xl text-accent">{jam(t.startTime)}</span>
                    <span>
                      {HARI[t.dayOfWeek]} — {t.label}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {roster.length > 0 && (
          <section
            aria-labelledby="petugas"
            className="flex flex-col gap-1 rounded-2xl bg-card px-5 py-3"
          >
            <h2 id="petugas" className="text-sm font-semibold text-primary">
              Petugas Minggu ini
            </h2>
            <ul>
              {roster.map((r) => (
                <li key={r.roleName} className="text-lg">
                  <span className="font-semibold">{r.roleName}:</span> {r.names.join(', ')}
                </li>
              ))}
            </ul>
          </section>
        )}

        {week && (
          <Link
            href="/warta"
            className="flex min-h-12 items-center rounded-2xl bg-card px-5 py-3 text-lg font-semibold text-primary underline"
          >
            Baca warta lengkap
          </Link>
        )}

        <Link
          href="/pertama-kali"
          className="flex min-h-12 flex-col justify-center rounded-2xl border-2 border-primary px-5 py-3"
        >
          <span className="text-lg font-semibold text-primary">Baru pertama kali?</span>
          <span>Pakaian, lama ibadah, anak-anak, parkir. Semua terjawab di sini.</span>
        </Link>

        {announcements.length > 0 && (
          <section
            aria-labelledby="pengumuman"
            className="flex flex-col gap-1 rounded-2xl bg-card px-5 py-3"
          >
            <h2 id="pengumuman" className="text-sm font-semibold text-primary">
              Pengumuman
            </h2>
            <ul>
              {announcements.map((a) => (
                <li key={a.id} className="text-lg">
                  {a.title}
                </li>
              ))}
            </ul>
            <Link
              href="/pengumuman"
              className="inline-flex min-h-12 items-center self-start underline"
            >
              Semua pengumuman
            </Link>
          </section>
        )}

        {sermon && (
          <Link
            href="/khotbah"
            className="flex min-h-12 flex-col justify-center rounded-2xl bg-card px-5 py-3"
          >
            <span className="text-sm font-semibold text-primary">Khotbah terbaru</span>
            <span className="text-lg font-semibold">{sermon.title}</span>
            <span>Tonton ulang dan baca ringkasannya</span>
          </Link>
        )}

        {devotional && (
          <Link
            href={`/renungan/${devotional.id}`}
            className="flex min-h-12 flex-col justify-center rounded-2xl bg-card px-5 py-3"
          >
            <span className="text-sm font-semibold text-primary">Renungan terbaru</span>
            <span className="text-lg font-semibold">{devotional.title}</span>
            {devotional.verseRef && <span>{devotional.verseRef}</span>}
          </Link>
        )}

        <Link href="/kalender" className="inline-flex min-h-12 items-center self-start underline">
          Lihat kalender acara
        </Link>
        <Link href="/notifikasi" className="inline-flex min-h-12 items-center self-start underline">
          Notifikasi & pasang aplikasi
        </Link>

        {week && week.announcements.length > 0 && (
          <section aria-labelledby="kabar" className="flex flex-col gap-3">
            <h2 id="kabar" className="text-xl font-semibold">
              Kabar jemaat
            </h2>
            <ul className="flex flex-col gap-3">
              {week.announcements.map((a, i) => (
                <li key={i} className="rounded-xl bg-card p-4">
                  <strong className="text-primary">{KIND_LABEL[a.kind]}</strong>
                  <p>{a.text}</p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <footer className="border-t border-primary/20 pt-4 text-sm opacity-80">{churchName}</footer>
    </div>
  )
}
