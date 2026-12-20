import { cacheLife, cacheTag } from 'next/cache'
import Link from 'next/link'
import { connection } from 'next/server'
import { getChurchProfile } from '@/lib/data/church'
import { listPublishedSermons } from '@/lib/data/sermons'
import { getSiteChrome } from '@/lib/data/site'
import { publicBirthdays } from '@/lib/data/birthdays'
import { listBulletinPrayers } from '@/lib/data/prayer'
import { publicRoster } from '@/lib/data/roster'
import { getPrimaryBranchId, getPublishedWeek, listPublishedWeeks } from '@/lib/data/weeks'
import { addDays, isMonday, jam, sundayLabel, type WeekContent } from '@/lib/weeks/content'
import { storyPages } from '@/lib/weeks/story'
import { PageIntro } from './PageHeader'
import { PrintControl } from './PrintControl'
import { PublicHeader } from './PublicHeader'
import { BTN_SECONDARY, CARD, H2, LINK, PAGE } from './ui'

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
  cacheTag('home', 'sermons')
  const [church, branchId] = await Promise.all([getChurchProfile(), getPrimaryBranchId()])
  if (branchId) cacheTag(`week:${branchId}`)
  const published = branchId ? await getPublishedWeek(branchId, startsOn) : null
  const archive = branchId ? await listPublishedWeeks(branchId, 30) : []
  // Khotbah yang disampaikan pada minggu itu (Senin–Minggu): ibadah dan khotbahnya saling menaut.
  const end = addDays(startsOn, 6)
  const sermon = branchId
    ? ((await listPublishedSermons(branchId, 60)).find(
        (x) => x.preachedOn >= startsOn && x.preachedOn <= end,
      ) ?? null)
    : null
  return { church, branchId, week: published?.content ?? null, archive, sermon }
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
  const site = await getSiteChrome()
  let target = startsOn
  if (target && !isMonday(target)) target = undefined
  if (!target) {
    const branchId = await getPrimaryBranchId()
    target = branchId ? (await listPublishedWeeks(branchId, 1))[0]?.startsOn : undefined
  }
  if (!target) {
    return (
      <>
        <PublicHeader {...site} />
        <main className={PAGE}>
          <PageIntro title="Warta">Belum ada warta yang diterbitkan.</PageIntro>
        </main>
      </>
    )
  }
  const { church, branchId, week, archive, sermon } = await getWartaData(target)
  if (!church || !week) {
    return (
      <>
        <PublicHeader {...site} />
        <main className={PAGE}>
          <PageIntro title="Warta tidak ditemukan">
            Warta untuk minggu itu belum diterbitkan.
          </PageIntro>
          <Link className={`${BTN_SECONDARY} self-start`} href="/warta">
            Lihat warta terbaru
          </Link>
        </main>
      </>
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
    <>
      <div className="print:hidden">
        <PublicHeader {...site} />
      </div>
      <div data-warta className={`${a5 ? 'warta-a5' : 'warta-a4'} ${PAGE}`}>
        <header className="warta-page flex flex-col gap-1 rounded-2xl bg-board p-[1.3333rem] text-on-board print:rounded-none">
          <p className="text-px16 font-semibold text-board-muted">{church.name}</p>
          <h1 className="text-px34 font-extrabold leading-tight">Warta Jemaat</h1>
          <p className="text-px20 font-semibold">{sundayLabel(target)}</p>
          {week.liturgicalName && (
            <p className="mt-1 self-start rounded-full bg-accent px-[0.6667rem] py-[0.2222rem] text-px14 font-bold text-on-accent">
              {week.liturgicalName}
            </p>
          )}
        </header>

        <PrintControl initial={a5 ? 'a5' : 'a4'} />

        <Ibadah week={week} sermon={sermon} />

        {week.manualPages.map((m) => (
          <Block key={m.title} label={m.title}>
            <h2 className={H2}>{m.title}</h2>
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
            {m.body && <p className="whitespace-pre-line">{m.body}</p>}
          </Block>
        ))}

        {roster.length > 0 && (
          <Block id="petugas" title="Petugas pelayanan">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              {roster.map((r) => (
                <Fact key={r.roleName} term={r.roleName}>
                  {r.names.join(', ')}
                </Fact>
              ))}
            </dl>
          </Block>
        )}

        {week.announcements.length > 0 && (
          <Block id="kabar" title="Kabar jemaat">
            <ul className="flex flex-col gap-2">
              {week.announcements.map((a) => (
                <li key={`${a.kind}-${a.text}`}>
                  {a.kind !== 'umum' && <span className="font-bold">{KIND_LABEL[a.kind]}: </span>}
                  {a.text}
                </li>
              ))}
            </ul>
          </Block>
        )}

        {prayers.length > 0 && (
          <Block id="doa" title="Pokok doa">
            <ul className="list-disc pl-6">
              {prayers.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </Block>
        )}

        {birthdays.length > 0 && (
          <Block id="ultah" title="Ulang tahun minggu ini">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              {birthdays.map((b) => (
                <Fact key={b.date} term={TGL_PENDEK.format(new Date(`${b.date}T00:00:00Z`))}>
                  {b.names.join(', ')}
                </Fact>
              ))}
            </dl>
          </Block>
        )}

        <Block id="rutin" title="Jadwal ibadah rutin">
          <ul>
            {church.serviceTimes.map((t) => (
              <li key={`${t.dayOfWeek}-${t.startTime}`}>
                {HARI[t.dayOfWeek]}, {jam(t.startTime)} — {t.label}
              </li>
            ))}
          </ul>
        </Block>

        <p className="text-center text-muted">Tuhan memberkati. Shalom.</p>

        {pages.length > 0 && (
          <section aria-labelledby="story" className="flex flex-col gap-3 print:hidden">
            <div>
              <h2 id="story" className={H2}>
                Gambar untuk story
              </h2>
              <p className="text-muted">
                Unduh per halaman (1080×1920) untuk dibagikan di WhatsApp atau Instagram.
              </p>
            </div>
            <ul className="flex flex-col gap-2">
              {pages.map((pg, i) => (
                <li key={i} className={`${CARD} flex items-center gap-3`}>
                  <span
                    aria-hidden="true"
                    className="num flex h-[2.2222rem] w-[2.2222rem] shrink-0 items-center justify-center rounded-full bg-primary text-px17 text-on-primary"
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">Halaman {i + 1}</p>
                    <p className="text-px14 text-muted">
                      {[
                        ...pg.sections.map((x) => x.title),
                        ...(pg.manual ? [pg.manual.title] : []),
                      ].join(', ')}
                    </p>
                  </div>
                  <a
                    className={`${BTN_SECONDARY} shrink-0`}
                    href={`/warta/${target}/story/${i + 1}`}
                    download={`warta-${target}-${i + 1}.png`}
                    aria-label={`Unduh halaman ${i + 1}`}
                  >
                    Unduh
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {older.length > 0 && (
          <section aria-labelledby="arsip" className="flex flex-col gap-1 print:hidden">
            <h2 id="arsip" className={H2}>
              Warta sebelumnya
            </h2>
            <ul>
              {older.map((w) => (
                <li key={w.startsOn}>
                  <Link className={LINK} href={`/warta/${w.startsOn}`}>
                    {TANGGAL.format(new Date(`${addDays(w.startsOn, 6)}T00:00:00Z`))}
                    {w.liturgicalName ? ` — ${w.liturgicalName}` : ''}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  )
}

/** Kartu isi warta: bertajuk (`id` + `title`) atau tanpa tajuk (`label`, untuk halaman manual yang membuat h2 sendiri). */
function Block({
  id,
  title,
  label,
  children,
}: {
  id?: string
  title?: string
  label?: string
  children: React.ReactNode
}) {
  return (
    <section
      aria-labelledby={id}
      aria-label={label}
      className={`warta-block ${CARD} flex flex-col gap-2`}
    >
      {title && (
        <h2 id={id} className={H2}>
          {title}
        </h2>
      )}
      {children}
    </section>
  )
}

function Fact({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="font-bold">{term}</dt>
      <dd>{children}</dd>
    </>
  )
}

function Ibadah({
  week,
  sermon,
}: {
  week: WeekContent
  sermon: { id: string; title: string; preacher: string } | null
}) {
  return (
    <section aria-labelledby="ibadah" className="flex flex-col gap-3">
      <h2 id="ibadah" className={H2}>
        Ibadah minggu ini
      </h2>
      {week.services.map((s) => (
        <article
          key={`${s.label}-${s.time}`}
          aria-label={s.label}
          className={`warta-block ${CARD} flex flex-col gap-3`}
        >
          <p className="flex items-baseline gap-3">
            <span className="num text-px34 text-primary">{jam(s.time)}</span>
            <span className="text-px19 font-bold">{s.label}</span>
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            {s.theme && <Fact term="Tema">{s.theme}</Fact>}
            {s.scriptureRef && <Fact term="Ayat">{s.scriptureRef}</Fact>}
            {s.preacher && <Fact term="Pembicara">{s.preacher}</Fact>}
            {s.songs.length > 0 && <Fact term="Lagu">{s.songs.join(', ')}</Fact>}
          </dl>
        </article>
      ))}
      {sermon && (
        <div className={`warta-block ${CARD} flex flex-col`}>
          <p className="text-px14 font-bold text-muted">Khotbah minggu ini</p>
          <p className="text-px17 font-bold">{sermon.title}</p>
          <Link className={`${LINK} self-start`} href={`/khotbah#${sermon.id}`}>
            Baca ringkasan atau tonton ulang
          </Link>
        </div>
      )}
    </section>
  )
}
