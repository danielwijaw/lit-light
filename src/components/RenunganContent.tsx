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
import { PageHeader } from './PageHeader'
import { SiteNav } from './SiteNav'
import { TextSizeControl } from './TextSize'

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
  const { churchName, item } = await getDevotionalPage(id, jakartaDate(new Date()))
  if (!item) notFound()
  const url = `${getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/renungan/${item.id}`
  const wa = `https://wa.me/?text=${encodeURIComponent(devotionalWhatsappText(churchName, item, url))}`
  const btn =
    'press flex min-h-[60px] items-center justify-center gap-2.5 rounded-2xl font-extrabold'

  // Skala kanvas HurufBesar dirancang pada akar 22px ("Sangat besar"): ukuran dalam rem = px/22.
  return (
    <div className="mx-auto max-w-[26.6667rem]">
      <PageHeader title="Renungan" href="/renungan">
        <TextSizeControl inline />
      </PageHeader>
      <article className="stagger flex flex-col gap-[0.8182rem] px-[0.9091rem] pb-8 pt-2 leading-[1.6]">
        <p className="text-[0.8182rem] text-muted">{label(item.publishOn)}</p>
        <h1 className="text-[1.5455rem] font-extrabold leading-[1.2]">{item.title}</h1>
        {item.verseRef && (
          <p className="text-[0.9091rem] font-bold text-muted">
            {item.verseRef}
            {item.verseAttribution && (
              <span className="ml-2 text-[0.7273rem] font-normal">{item.verseAttribution}</span>
            )}
          </p>
        )}
        {item.image && (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element -- sudah WebP dan diperkecil di server */}
            <img
              src={`/media/${item.image.mediaId}`}
              alt={item.image.alt}
              width={item.image.width}
              height={item.image.height}
              loading="lazy"
              decoding="async"
              className="h-auto w-full rounded-2xl"
            />
          </figure>
        )}
        <Dengarkan
          text={speechText(item)}
          label="Dengarkan renungan"
          icon
          className={`${btn} bg-primary text-on-primary`}
        />
        {item.verseQuote && <blockquote>&ldquo;{item.verseQuote}&rdquo;</blockquote>}
        {item.body && <p className="whitespace-pre-line">{item.body}</p>}
        {item.prayer && (
          <div className="rounded-2xl bg-card px-[0.8182rem] py-[0.7273rem] text-[0.9545rem]">
            <b>Doa hari ini</b>
            <br />
            {item.prayer}
          </div>
        )}
        {item.author && <p className="italic text-muted">— {item.author}</p>}
        <a
          href={wa}
          rel="noopener noreferrer"
          className={`${btn} bg-soft text-[0.9091rem] text-on-soft`}
        >
          Bagikan ke WhatsApp
        </a>
        {item.verseQuote && (
          <a
            href={`/renungan/${item.id}/kartu`}
            download={`kartu-ayat-${item.publishOn}.png`}
            className={`${btn} bg-soft text-[0.9091rem] text-on-soft`}
          >
            Simpan kartu ayat untuk story
          </a>
        )}
        <Link
          href="/renungan"
          className="inline-flex min-h-[48px] items-center self-start underline"
        >
          Renungan lainnya
        </Link>
      </article>
    </div>
  )
}
