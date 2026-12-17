import { cacheLife, cacheTag } from 'next/cache'
import Link from 'next/link'
import { connection } from 'next/server'
import { type Announcement, KIND_LABELS } from '@/lib/announcements/schema'
import { getChurchProfile } from '@/lib/data/church'
import { listActiveAnnouncements } from '@/lib/data/announcements'
import { listMenu, type MenuItem } from '@/lib/data/pages'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { jakartaDate } from '@/lib/weeks/content'
import { SiteNav } from './SiteNav'

/** Pengumuman yang sedang tampil; `today` ikut kunci cache supaya periode berganti sendiri. */
export async function getActiveAnnouncements(today: string) {
  'use cache'
  cacheLife('hours')
  cacheTag('announcements', 'menu')
  const branchId = await getPrimaryBranchId()
  const [church, items, menu] = await Promise.all([
    getChurchProfile(),
    listActiveAnnouncements(branchId, today),
    listMenu(),
  ])
  return { churchName: church?.name ?? 'Lit Light', items, menu }
}

/** Sukacita biasa; dukacita tenang: tanpa warna aksen, tanpa ikon (design.md §6). */
function Item({ a }: { a: Announcement }) {
  const calm = a.kind === 'dukacita'
  return (
    <li className={calm ? 'rounded-2xl border border-ink/30 p-4' : 'rounded-2xl bg-card p-4'}>
      <h3 className="text-lg font-semibold">{a.title}</h3>
      {a.body && <p className="whitespace-pre-line">{a.body}</p>}
    </li>
  )
}

/** Murni presentasi (sinkron) agar mudah dites. */
export function PengumumanView(props: {
  churchName: string
  menu: MenuItem[]
  items: Announcement[]
}) {
  const { churchName, menu, items } = props
  const pengumuman = items.filter((a) => a.kind === 'umum')
  const kabar = items.filter((a) => a.kind !== 'umum')
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
      <header className="flex flex-col">
        <Link
          href="/"
          className="inline-flex min-h-12 items-center text-lg font-semibold text-primary"
        >
          {churchName}
        </Link>
        <SiteNav menu={menu} />
      </header>
      <main className="flex flex-col gap-8">
        <h1 className="text-3xl font-bold">Pengumuman</h1>
        {items.length === 0 && <p>Belum ada pengumuman saat ini.</p>}
        {pengumuman.length > 0 && (
          <section aria-labelledby="umum" className="flex flex-col gap-3">
            <h2 id="umum" className="text-xl font-semibold text-primary">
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
            <h2 id="kabar" className="text-xl font-semibold text-primary">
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
    </div>
  )
}

export async function PengumumanContent() {
  await connection()
  const { churchName, items, menu } = await getActiveAnnouncements(jakartaDate(new Date()))
  return <PengumumanView churchName={churchName} menu={menu} items={items} />
}
