import Link from 'next/link'
import { cacheLife, cacheTag } from 'next/cache'
import { connection } from 'next/server'
import { dayLabel, occurrences } from '@/lib/calendar/events'
import { getChurchProfile } from '@/lib/data/church'
import { listEvents } from '@/lib/data/events'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { addDays, jakartaDate, jam } from '@/lib/weeks/content'

export const CALENDAR_DAYS = 60

/** Kalender publik di-cache dan dibuang saat acara berubah; `today` ikut kunci cache. */
export async function getCalendarData(today: string) {
  'use cache'
  cacheLife('hours')
  cacheTag('calendar')
  const [church, branchId] = await Promise.all([getChurchProfile(), getPrimaryBranchId()])
  const events = await listEvents(branchId)
  return {
    churchName: church?.name ?? 'Lit Light',
    items: occurrences(events, today, addDays(today, CALENDAR_DAYS)),
  }
}

export async function KalenderContent() {
  await connection()
  const { churchName, items } = await getCalendarData(jakartaDate(new Date()))
  const byDate = Map.groupBy(items, (o) => o.date)

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-8">
      <header>
        <p className="font-semibold text-primary">{churchName}</p>
        <h1 className="text-3xl font-bold">Kalender</h1>
        <p>Acara {CALENDAR_DAYS} hari ke depan.</p>
      </header>

      {/* Unduhan berkas (route handler), bukan navigasi halaman: <a> biasa yang benar. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a
        href="/kalender/ics"
        className="inline-flex min-h-12 items-center self-start rounded-xl bg-primary px-6 text-on-primary"
      >
        Simpan semua ke kalender HP (.ics)
      </a>

      {items.length === 0 ? (
        <p>Belum ada acara dalam {CALENDAR_DAYS} hari ke depan.</p>
      ) : (
        [...byDate].map(([date, list]) => (
          <section key={date} aria-label={dayLabel(date)} className="flex flex-col gap-2">
            <h2 className="text-xl font-semibold">{dayLabel(date)}</h2>
            <ul className="flex flex-col gap-2">
              {list.map(({ event }) => (
                <li key={event.id} className="flex flex-col gap-1 rounded-xl bg-card p-4">
                  <p className="flex items-baseline gap-3">
                    <span className="board-figure text-2xl text-primary">
                      {jam(event.startTime)}
                    </span>
                    <span className="text-lg font-semibold">{event.title}</span>
                  </p>
                  {event.location && <p>{event.location}</p>}
                  {event.description && <p>{event.description}</p>}
                  {event.repeat === 'weekly' && <p className="text-sm opacity-80">Setiap minggu</p>}
                  <a
                    href={`/kalender/ics?id=${event.id}`}
                    className="inline-flex min-h-12 items-center self-start underline"
                  >
                    Tambah ke kalender saya
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
      <Link href="/" className="inline-flex min-h-12 items-center self-start underline">
        Kembali ke beranda
      </Link>
    </main>
  )
}
