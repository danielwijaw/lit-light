import { cacheLife, cacheTag } from 'next/cache'
import Link from 'next/link'
import { connection } from 'next/server'
import { getChurchProfile } from '@/lib/data/church'
import { publicBirthdays } from '@/lib/data/birthdays'
import { listBulletinPrayers } from '@/lib/data/prayer'
import { publicRoster } from '@/lib/data/roster'
import { getPrimaryBranchId, getPublishedWeek, listPublishedWeeks } from '@/lib/data/weeks'
import { addDays, isMonday, jam, sundayLabel, type WeekContent } from '@/lib/weeks/content'
import { storyPages } from '@/lib/weeks/story'
import { PrintButton } from './PrintButton'

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const KIND_LABEL = { umum: 'Pengumuman', sukacita: 'Sukacita', dukacita: 'Dukacita' } as const
const TGL_PENDEK = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const TANGGAL = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/** Data warta untuk satu minggu: snapshot terbit (di-cache, ditandai per cabang). Petugas diambil terpisah, langsung. */
async function getWartaData(startsOn: string) {
  'use cache'
  cacheLife('days')
  cacheTag('home')
  const [church, branchId] = await Promise.all([getChurchProfile(), getPrimaryBranchId()])
  if (branchId) cacheTag(`week:${branchId}`)
  const published = branchId ? await getPublishedWeek(branchId, startsOn) : null
  const archive = branchId ? await listPublishedWeeks(branchId, 30) : []
  return { church, branchId, week: published?.content ?? null, archive }
}

/** Warta mingguan: keluaran Minggu Ini yang terbit (spec §4.8). `startsOn` kosong → minggu terbit terbaru. */
export async function WartaContent({
  startsOn,
  kertas = 'a4',
}: {
  startsOn?: string
  kertas?: string
}) {
  await connection()
  let target = startsOn
  if (target && !isMonday(target)) target = undefined
  if (!target) {
    const branchId = await getPrimaryBranchId()
    target = branchId ? (await listPublishedWeeks(branchId, 1))[0]?.startsOn : undefined
  }
  if (!target) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Warta</h1>
        <p>Belum ada warta yang diterbitkan.</p>
        <Link className="underline" href="/">
          Kembali ke beranda
        </Link>
      </main>
    )
  }
  const { church, branchId, week, archive } = await getWartaData(target)
  if (!church || !week) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Warta tidak ditemukan</h1>
        <p>Warta untuk minggu itu belum diterbitkan.</p>
        <Link className="underline" href="/warta">
          Lihat warta terbaru
        </Link>
      </main>
    )
  }
  // Petugas diambil langsung (tanpa cache bersama) agar penarikan persetujuan berlaku seketika.
  const roster = branchId ? await publicRoster(branchId, addDays(target, 6)) : []
  // Pokok doa & ulang tahun juga langsung: ditutup/ditarik izinnya → hilang seketika.
  const prayers = branchId ? await listBulletinPrayers(branchId) : []
  const birthdays = branchId ? await publicBirthdays(branchId, target) : []
  const pages = storyPages(week, { roster, prayers, birthdays })
  const a5 = kertas === 'a5'
  const older = archive.filter((w) => w.startsOn !== target)

  return (
    <div
      className={`${a5 ? 'warta-a5' : 'warta-a4'} mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6`}
    >
      <nav aria-label="Warta" className="flex flex-wrap items-center gap-4 print:hidden">
        <Link className="inline-flex min-h-12 items-center underline" href="/">
          Beranda
        </Link>
        <PrintButton />
        <Link
          className="inline-flex min-h-12 items-center underline"
          href={`/warta/${target}?kertas=${a5 ? 'a4' : 'a5'}`}
        >
          Cetak ukuran {a5 ? 'A4' : 'A5'}
        </Link>
      </nav>

      <header className="warta-page flex flex-col gap-1 rounded-2xl bg-board p-6 text-on-board print:rounded-none">
        <p className="text-lg font-semibold">{church.name}</p>
        <h1 className="text-3xl font-bold">Warta Jemaat</h1>
        <p className="text-xl">{sundayLabel(target)}</p>
        {week.liturgicalName && <p>{week.liturgicalName}</p>}
      </header>

      <Ibadah week={week} />

      {week.manualPages.map((m) => (
        <article
          key={m.title}
          aria-label={m.title}
          className="warta-block flex flex-col gap-3 rounded-2xl bg-card p-5"
        >
          <h2 className="text-xl font-semibold text-primary">{m.title}</h2>
          {m.image && (
            <figure>
              {/* eslint-disable-next-line @next/next/no-img-element -- sudah WebP dan diperkecil di server */}
              <img
                src={`/media/${m.image.mediaId}`}
                alt={m.image.alt}
                width={m.image.width}
                height={m.image.height}
                loading="lazy"
                className="h-auto w-full rounded-xl"
              />
            </figure>
          )}
          {m.body && <p className="whitespace-pre-line text-lg">{m.body}</p>}
        </article>
      ))}

      {roster.length > 0 && (
        <section aria-labelledby="petugas" className="warta-block rounded-2xl bg-card p-5">
          <h2 id="petugas" className="text-xl font-semibold text-primary">
            Petugas pelayanan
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

      {week.announcements.length > 0 && (
        <section aria-labelledby="kabar" className="warta-block rounded-2xl bg-card p-5">
          <h2 id="kabar" className="text-xl font-semibold text-primary">
            Kabar jemaat
          </h2>
          <ul className="flex flex-col gap-2">
            {week.announcements.map((a) => (
              <li key={`${a.kind}-${a.text}`} className="text-lg">
                {a.kind !== 'umum' && <span className="font-semibold">{KIND_LABEL[a.kind]}: </span>}
                {a.text}
              </li>
            ))}
          </ul>
        </section>
      )}

      {prayers.length > 0 && (
        <section aria-labelledby="doa" className="warta-block rounded-2xl bg-card p-5">
          <h2 id="doa" className="text-xl font-semibold text-primary">
            Pokok doa
          </h2>
          <ul className="list-disc pl-6">
            {prayers.map((p) => (
              <li key={p} className="text-lg">
                {p}
              </li>
            ))}
          </ul>
        </section>
      )}

      {birthdays.length > 0 && (
        <section aria-labelledby="ultah" className="warta-block rounded-2xl bg-card p-5">
          <h2 id="ultah" className="text-xl font-semibold text-primary">
            Ulang tahun minggu ini
          </h2>
          <ul>
            {birthdays.map((b) => (
              <li key={b.date} className="text-lg">
                <span className="font-semibold">
                  {TGL_PENDEK.format(new Date(`${b.date}T00:00:00Z`))}:
                </span>{' '}
                {b.names.join(', ')}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="rutin" className="warta-block rounded-2xl bg-card p-5">
        <h2 id="rutin" className="text-xl font-semibold text-primary">
          Jadwal ibadah rutin
        </h2>
        <ul>
          {church.serviceTimes.map((t) => (
            <li key={`${t.dayOfWeek}-${t.startTime}`} className="text-lg">
              {HARI[t.dayOfWeek]}, {jam(t.startTime)} — {t.label}
            </li>
          ))}
        </ul>
      </section>

      <p className="text-center">Tuhan memberkati. Shalom.</p>

      {pages.length > 0 && (
        <section aria-labelledby="story" className="print:hidden">
          <h2 id="story" className="text-xl font-semibold text-primary">
            Gambar untuk story
          </h2>
          <p>Unduh per halaman (1080×1920) untuk dibagikan di WhatsApp atau Instagram.</p>
          <ul className="flex flex-wrap gap-x-5">
            {pages.map((pg, i) => (
              <li key={i}>
                <a
                  className="inline-flex min-h-12 items-center underline"
                  href={`/warta/${target}/story/${i + 1}`}
                  download={`warta-${target}-${i + 1}.png`}
                >
                  Halaman {i + 1}:{' '}
                  {[
                    ...pg.sections.map((x) => x.title),
                    ...(pg.manual ? [pg.manual.title] : []),
                  ].join(', ')}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {older.length > 0 && (
        <section aria-labelledby="arsip" className="print:hidden">
          <h2 id="arsip" className="text-xl font-semibold text-primary">
            Warta sebelumnya
          </h2>
          <ul>
            {older.map((w) => (
              <li key={w.startsOn}>
                <Link
                  className="inline-flex min-h-12 items-center underline"
                  href={`/warta/${w.startsOn}`}
                >
                  {TANGGAL.format(new Date(`${addDays(w.startsOn, 6)}T00:00:00Z`))}
                  {w.liturgicalName ? ` — ${w.liturgicalName}` : ''}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

function Ibadah({ week }: { week: WeekContent }) {
  return (
    <section aria-labelledby="ibadah" className="flex flex-col gap-4">
      <h2 id="ibadah" className="text-xl font-semibold text-primary">
        Ibadah minggu ini
      </h2>
      {week.services.map((s) => (
        <article
          key={`${s.label}-${s.time}`}
          aria-label={s.label}
          className="warta-block rounded-2xl bg-card p-5"
        >
          <p className="flex items-baseline gap-3">
            <span className="text-3xl font-bold text-primary">{jam(s.time)}</span>
            <span className="text-lg font-semibold">{s.label}</span>
          </p>
          {s.theme && <p className="text-lg">Tema: {s.theme}</p>}
          {s.scriptureRef && <p>Ayat: {s.scriptureRef}</p>}
          {s.preacher && <p>Pembicara: {s.preacher}</p>}
          {s.songs.length > 0 && <p>Lagu: {s.songs.join(', ')}</p>}
        </article>
      ))}
    </section>
  )
}
