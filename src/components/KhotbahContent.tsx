import { cacheLife, cacheTag } from 'next/cache'
import Link from 'next/link'
import { connection } from 'next/server'
import { getChurchProfile } from '@/lib/data/church'
import { listMenu, type MenuItem } from '@/lib/data/pages'
import { listPublishedSermons } from '@/lib/data/sermons'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import type { Sermon } from '@/lib/sermons/schema'
import { SiteNav } from './SiteNav'

const TANGGAL = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const label = (ymd: string) => TANGGAL.format(new Date(`${ymd}T12:00:00+07:00`))

export async function getSermonList() {
  'use cache'
  cacheLife('hours')
  cacheTag('sermons', 'menu')
  const branchId = await getPrimaryBranchId()
  const [church, items, menu] = await Promise.all([
    getChurchProfile(),
    listPublishedSermons(branchId),
    listMenu(),
  ])
  return { churchName: church?.name ?? 'Lit Light', items, menu }
}

/** Murni presentasi (sinkron) agar mudah dites. Video hanya tautan keluar, bukan iframe. */
export function KhotbahView(props: { churchName: string; menu: MenuItem[]; items: Sermon[] }) {
  const { churchName, menu, items } = props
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
      <main className="flex flex-col gap-4">
        <h1 className="text-3xl font-bold">Khotbah</h1>
        <p>Ikut dari rumah: tonton ulang khotbah dan baca ringkasannya.</p>
        {items.length === 0 && <p>Belum ada khotbah.</p>}
        <ul className="flex flex-col gap-4">
          {items.map((s) => (
            <li key={s.id} className="flex flex-col gap-2 rounded-2xl bg-card p-4">
              <p className="text-sm">
                {label(s.preachedOn)}
                {s.preacher && ` · ${s.preacher}`}
              </p>
              <h2 className="text-xl font-semibold">{s.title}</h2>
              {s.verseRef && <p>{s.verseRef}</p>}
              {s.summary && <p className="whitespace-pre-line">{s.summary}</p>}
              {s.videoUrl && (
                <a
                  href={s.videoUrl}
                  rel="noopener noreferrer"
                  className="inline-flex min-h-12 items-center self-start rounded-xl bg-primary px-6 text-on-primary"
                >
                  Tonton khotbah
                </a>
              )}
            </li>
          ))}
        </ul>
      </main>
    </div>
  )
}

export async function KhotbahContent() {
  await connection()
  const { churchName, items, menu } = await getSermonList()
  return <KhotbahView churchName={churchName} menu={menu} items={items} />
}
