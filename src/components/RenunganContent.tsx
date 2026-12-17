import { cacheLife, cacheTag } from 'next/cache'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { getChurchProfile } from '@/lib/data/church'
import { getPublishedDevotional, listPublishedDevotionals } from '@/lib/data/devotionals'
import { listMenu } from '@/lib/data/pages'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { devotionalWhatsappText } from '@/lib/devotionals/schema'
import { speechText } from '@/lib/devotionals/speech'
import { getEnv } from '@/lib/env'
import { jakartaDate } from '@/lib/weeks/content'
import { Dengarkan } from './Dengarkan'
import { SiteNav } from './SiteNav'

const TANGGAL = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const label = (ymd: string) => TANGGAL.format(new Date(`${ymd}T12:00:00+07:00`))

/** Daftar renungan tayang; `today` ikut kunci cache supaya renungan terjadwal muncul pada harinya. */
export async function getDevotionalList(today: string) {
  'use cache'
  cacheLife('hours')
  cacheTag('devotionals', 'menu')
  const branchId = await getPrimaryBranchId()
  const [church, items, menu] = await Promise.all([
    getChurchProfile(),
    listPublishedDevotionals(branchId, today),
    listMenu(),
  ])
  return { churchName: church?.name ?? 'Lit Light', items, menu }
}

export async function getDevotionalPage(id: string, today: string) {
  'use cache'
  cacheLife('hours')
  cacheTag('devotionals', 'menu')
  const branchId = await getPrimaryBranchId()
  const [church, item, menu] = await Promise.all([
    getChurchProfile(),
    getPublishedDevotional(id, branchId, today),
    listMenu(),
  ])
  return { churchName: church?.name ?? 'Lit Light', item, menu }
}

function Header({
  churchName,
  menu,
}: {
  churchName: string
  menu: Awaited<ReturnType<typeof listMenu>>
}) {
  return (
    <header className="flex flex-col">
      <Link
        href="/"
        className="inline-flex min-h-12 items-center text-lg font-semibold text-primary"
      >
        {churchName}
      </Link>
      <SiteNav menu={menu} />
    </header>
  )
}

export async function RenunganList() {
  await connection()
  const { churchName, items, menu } = await getDevotionalList(jakartaDate(new Date()))
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
      <Header churchName={churchName} menu={menu} />
      <main className="flex flex-col gap-4">
        <h1 className="text-3xl font-bold">Renungan</h1>
        {items.length === 0 && <p>Belum ada renungan.</p>}
        <ul className="flex flex-col gap-3">
          {items.map((d) => (
            <li key={d.id} className="rounded-2xl bg-card p-4">
              <p className="text-sm">{label(d.publishOn)}</p>
              <Link
                href={`/renungan/${d.id}`}
                className="inline-flex min-h-12 items-center text-lg font-semibold underline"
              >
                {d.title}
              </Link>
              {d.verseRef && <p>{d.verseRef}</p>}
            </li>
          ))}
        </ul>
      </main>
    </div>
  )
}

export async function RenunganDetail({ id }: { id: string }) {
  await connection()
  const { churchName, item, menu } = await getDevotionalPage(id, jakartaDate(new Date()))
  if (!item) notFound()
  const url = `${getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/renungan/${item.id}`
  const wa = `https://wa.me/?text=${encodeURIComponent(devotionalWhatsappText(churchName, item, url))}`

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-6">
      <Header churchName={churchName} menu={menu} />
      <main className="flex flex-col gap-6">
        <article className="flex flex-col gap-4">
          <p className="text-sm">{label(item.publishOn)}</p>
          <h1 className="text-3xl font-bold">{item.title}</h1>
          {item.verseRef && (
            <blockquote className="rounded-2xl bg-card p-4">
              <p className="font-semibold text-primary">{item.verseRef}</p>
              {item.verseQuote && <p className="text-lg">&ldquo;{item.verseQuote}&rdquo;</p>}
              {item.verseAttribution && <p className="text-sm">{item.verseAttribution}</p>}
            </blockquote>
          )}
          {item.body && <p className="whitespace-pre-line text-lg leading-relaxed">{item.body}</p>}
          {item.author && <p className="italic">— {item.author}</p>}
        </article>
        <div className="flex flex-wrap gap-3">
          <Dengarkan text={speechText(item)} />
          <a
            href={wa}
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center rounded-xl bg-primary px-6 text-on-primary"
          >
            Bagikan ke WhatsApp
          </a>
        </div>
        <Link href="/renungan" className="inline-flex min-h-12 items-center self-start underline">
          Renungan lainnya
        </Link>
      </main>
    </div>
  )
}
