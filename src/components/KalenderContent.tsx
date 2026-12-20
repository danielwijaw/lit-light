import { cacheLife, cacheTag } from 'next/cache'
import { connection } from 'next/server'
import { dayLabel, occurrences } from '@/lib/calendar/events'
import { listEvents } from '@/lib/data/events'
import { getSiteChrome } from '@/lib/data/site'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { addDays, jakartaDate, jam } from '@/lib/weeks/content'
import { PageIntro } from './PageHeader'
import { Pagination, pageFromQuery } from './Pagination'
import { PublicHeader } from './PublicHeader'
import { BTN_PRIMARY, BTN_SECONDARY, CARD, H2, PAGE } from './ui'

export const CALENDAR_DAYS = 60
/** Hari berisi acara per halaman: daftar tetap ringan walau acaranya ratusan. */
export const DAYS_PER_PAGE = 7

/** Kalender publik di-cache dan dibuang saat acara berubah; `today` ikut kunci cache. */
export async function getCalendarData(today: string) {
  'use cache'
  cacheLife('hours')
  cacheTag('calendar')
  const branchId = await getPrimaryBranchId()
  const events = await listEvents(branchId)
  return {
    items: occurrences(events, today, addDays(today, CALENDAR_DAYS)),
  }
}

export async function KalenderContent({ hal }: { hal?: string }) {
  await connection()
  const [site, { items }] = await Promise.all([
    getSiteChrome(),
    getCalendarData(jakartaDate(new Date())),
  ])
  const byDate = [...Map.groupBy(items, (o) => o.date)]
  const total = Math.max(1, Math.ceil(byDate.length / DAYS_PER_PAGE))
  const page = pageFromQuery(hal, total)
  const shown = byDate.slice((page - 1) * DAYS_PER_PAGE, page * DAYS_PER_PAGE)

  return (
    <>
      <PublicHeader {...site} />
      <main className={PAGE}>
        <PageIntro title="Kalender">Acara {CALENDAR_DAYS} hari ke depan.</PageIntro>

        {/* Unduhan berkas (route handler), bukan navigasi halaman: <a> biasa yang benar. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/kalender/ics" className={`${BTN_PRIMARY} self-start`}>
          Simpan semua ke kalender HP
        </a>

        {items.length === 0 ? (
          <p>Belum ada acara dalam {CALENDAR_DAYS} hari ke depan.</p>
        ) : (
          shown.map(([date, list]) => (
            <section key={date} aria-label={dayLabel(date)} className="flex flex-col gap-2">
              <h2 className={H2}>{dayLabel(date)}</h2>
              <ul className="flex flex-col gap-3">
                {list.map(({ event }) => (
                  <li key={event.id} className={`${CARD} flex flex-col gap-2`}>
                    <p className="flex items-baseline gap-3">
                      <span className="num text-px28 text-primary">{jam(event.startTime)}</span>
                      <span className="text-px19 font-bold leading-tight">{event.title}</span>
                    </p>
                    {event.location && <p>{event.location}</p>}
                    {event.description && <p className="text-muted">{event.description}</p>}
                    {event.repeat === 'weekly' && (
                      <p className="text-px14 text-muted">Setiap minggu</p>
                    )}
                    <a
                      href={`/kalender/ics?id=${event.id}`}
                      className={`${BTN_SECONDARY} self-start`}
                    >
                      Tambah ke kalender saya
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
        <Pagination
          page={page}
          total={total}
          href={(n) => (n === 1 ? '/kalender' : `/kalender?hal=${n}`)}
        />
      </main>
    </>
  )
}
