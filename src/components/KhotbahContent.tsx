import { cacheLife, cacheTag } from 'next/cache'
import Link from 'next/link'
import { connection } from 'next/server'
import { listPublishedSermons } from '@/lib/data/sermons'
import { getSiteChrome } from '@/lib/data/site'
import { getPrimaryBranchId, listPublishedWeeks } from '@/lib/data/weeks'
import type { Sermon } from '@/lib/sermons/schema'
import { weekStart } from '@/lib/weeks/content'
import { PageIntro } from './PageHeader'
import { PublicHeader } from './PublicHeader'
import { BTN_PRIMARY, CARD, LINK, PAGE } from './ui'

const TANGGAL = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const label = (ymd: string) => TANGGAL.format(new Date(`${ymd}T12:00:00+07:00`))

/** Khotbah = rekaman dan ringkasan ibadah Minggu; `wartaOn` menaut ke warta minggu itu bila sudah terbit. */
export type SermonItem = Sermon & { wartaOn: string | null }

export async function getSermonList() {
  'use cache'
  cacheLife('hours')
  cacheTag('sermons', 'home')
  const branchId = await getPrimaryBranchId()
  const [items, weeks] = await Promise.all([
    listPublishedSermons(branchId),
    branchId ? listPublishedWeeks(branchId, 60) : [],
  ])
  const published = new Set(weeks.map((w) => w.startsOn))
  return {
    items: items.map((s): SermonItem => {
      const monday = weekStart(new Date(`${s.preachedOn}T12:00:00+07:00`))
      return { ...s, wartaOn: published.has(monday) ? monday : null }
    }),
  }
}

/** Murni presentasi (sinkron) agar mudah dites. Video hanya tautan keluar, bukan iframe. */
export function KhotbahView({ items }: { items: SermonItem[] }) {
  return (
    <main className={PAGE}>
      <PageIntro title="Khotbah">
        Ikut dari rumah: tonton ulang khotbah ibadah Minggu dan baca ringkasannya.
      </PageIntro>
      {items.length === 0 && <p>Belum ada khotbah.</p>}
      <ul className="flex flex-col gap-3">
        {items.map((s) => (
          <li key={s.id} id={s.id} className={`${CARD} flex scroll-mt-4 flex-col gap-2`}>
            <p className="text-px14 text-muted">
              {label(s.preachedOn)}
              {s.preacher && ` · ${s.preacher}`}
            </p>
            <h2 className="text-px21 font-extrabold leading-tight">{s.title}</h2>
            {s.verseRef && <p className="font-semibold text-muted">{s.verseRef}</p>}
            {s.summary && <p className="whitespace-pre-line">{s.summary}</p>}
            {s.videoUrl && (
              <a
                href={s.videoUrl}
                rel="noopener noreferrer"
                className={`${BTN_PRIMARY} mt-1 self-start`}
              >
                Tonton khotbah
              </a>
            )}
            {s.wartaOn && (
              <Link href={`/warta/${s.wartaOn}`} className={`${LINK} self-start`}>
                Lihat warta ibadah minggu itu
              </Link>
            )}
          </li>
        ))}
      </ul>
    </main>
  )
}

export async function KhotbahContent() {
  await connection()
  const [site, { items }] = await Promise.all([getSiteChrome(), getSermonList()])
  return (
    <>
      <PublicHeader {...site} />
      <KhotbahView items={items} />
    </>
  )
}
