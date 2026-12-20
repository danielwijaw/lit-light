import { cacheLife, cacheTag } from 'next/cache'
import { connection } from 'next/server'
import { type Announcement, KIND_LABELS } from '@/lib/announcements/schema'
import { listActiveAnnouncements } from '@/lib/data/announcements'
import { getSiteChrome } from '@/lib/data/site'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { jakartaDate } from '@/lib/weeks/content'
import { PageIntro } from './PageHeader'
import { PublicHeader } from './PublicHeader'
import { CARD, H2, PAGE } from './ui'

/** Pengumuman yang sedang tampil; `today` ikut kunci cache supaya periode berganti sendiri. */
export async function getActiveAnnouncements(today: string) {
  'use cache'
  cacheLife('hours')
  cacheTag('announcements')
  const branchId = await getPrimaryBranchId()
  return { items: await listActiveAnnouncements(branchId, today) }
}

/** Sukacita biasa; dukacita tenang: tanpa warna aksen, tanpa ikon (design.md §6). */
function Item({ a }: { a: Announcement }) {
  const calm = a.kind === 'dukacita'
  return (
    <li
      className={`flex flex-col gap-1 ${calm ? 'rounded-2xl border border-ink/30 p-[1.1111rem]' : CARD}`}
    >
      <h3 className="text-px19 font-bold leading-tight">{a.title}</h3>
      {a.body && <p className="whitespace-pre-line">{a.body}</p>}
    </li>
  )
}

/** Murni presentasi (sinkron) agar mudah dites. */
export function PengumumanView({ items }: { items: Announcement[] }) {
  const pengumuman = items.filter((a) => a.kind === 'umum')
  const kabar = items.filter((a) => a.kind !== 'umum')
  return (
    <main className={PAGE}>
      <PageIntro title="Pengumuman">Kabar terbaru dari gereja untuk minggu-minggu ini.</PageIntro>
      {items.length === 0 && <p>Belum ada pengumuman saat ini.</p>}
      {pengumuman.length > 0 && (
        <section aria-labelledby="umum" className="flex flex-col gap-3">
          <h2 id="umum" className={H2}>
            {KIND_LABELS.umum}
          </h2>
          <ul className="flex flex-col gap-3">
            {pengumuman.map((a) => (
              <Item key={a.id} a={a} />
            ))}
          </ul>
        </section>
      )}
      {kabar.length > 0 && (
        <section aria-labelledby="kabar" className="flex flex-col gap-3">
          <h2 id="kabar" className={H2}>
            Kabar jemaat
          </h2>
          <ul className="flex flex-col gap-3">
            {kabar.map((a) => (
              <Item key={a.id} a={a} />
            ))}
          </ul>
        </section>
      )}
    </main>
  )
}

export async function PengumumanContent() {
  await connection()
  const [site, { items }] = await Promise.all([
    getSiteChrome(),
    getActiveAnnouncements(jakartaDate(new Date())),
  ])
  return (
    <>
      <PublicHeader {...site} />
      <PengumumanView items={items} />
    </>
  )
}
