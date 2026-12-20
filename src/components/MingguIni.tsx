import Link from 'next/link'
import { Dengarkan } from './Dengarkan'
import { PublicFooter } from './PublicFooter'
import { PublicHeader } from './PublicHeader'
import { BTN_SECONDARY } from './ui'
import type { BranchDetail } from '@/lib/data/branches'
import type { MenuItem } from '@/lib/data/pages'
import { dayLabelShort } from '@/lib/home/agenda'
import { boardSongs, HARI, mapsLink, sundayShort, timeGlyphs } from '@/lib/home/format'
import { jam, type WeekContent } from '@/lib/weeks/content'

type Church = {
  name: string
  city: string
  logoMediaId?: string | null
  address: string
  officeHours: string
  officeWa: string
  serviceTimes: { dayOfWeek: number; startTime: string; label: string }[]
}

const KABAR = {
  dukacita: { label: 'Turut berduka', border: 'border-muted' },
  sukacita: { label: 'Sukacita', border: 'border-accent' },
  umum: { label: 'Kabar', border: 'border-accent' },
} as const

/** Ubin angka papan: tiap digit satu ubin, titik tanpa ubin (kanvas BerandaA). */
function Glyphs({ time }: { time: string }) {
  return (
    <span className="flex gap-[0.1667rem]" aria-label={jam(time)} role="img">
      {timeGlyphs(time).map((g, i) =>
        g === '.' ? (
          <span key={i} className="num self-center text-px30" aria-hidden="true">
            .
          </span>
        ) : (
          <span
            key={i}
            aria-hidden="true"
            className="tile num h-[2.1111rem] w-[1.3333rem] text-px28"
          >
            {g}
          </span>
        ),
      )}
    </span>
  )
}

/** Bagian yang sedang diisi di wizard Siapkan Minggu (pratinjau pengurus): diberi garis kuning. */
export type Highlight = 'tema' | 'lagu' | 'petugas' | 'kabar'
const HL = 'outline outline-2 outline-offset-[3px] outline-accent rounded-md'

const btn =
  'press inline-flex min-h-[48px] flex-1 items-center justify-center gap-[0.4444rem] rounded-[0.7778rem] px-[0.8889rem] text-px16 font-bold'

/**
 * Beranda "Minggu Ini", arah A "Papan" (docs/design.md §5a, kanvas BerandaA). Murni presentasi:
 * data masuk lewat props supaya mudah dites dan bisa dipakai ulang untuk pratinjau pengurus.
 */
export function MingguIni(props: {
  church: Church
  startsOn: string
  week: WeekContent | null
  menu?: MenuItem[]
  welcome?: { dress: string; duration: string; kids: string; access: string }
  agenda?: { id: string; date: string; title: string; time: string; location: string }[]
  devotional?: {
    id: string
    title: string
    verseRef: string
    excerpt: string
    speech: string
    waUrl: string
  } | null
  birthdays?: string[]
  komselCount?: number
  branches?: BranchDetail[]
  /** Hanya untuk pratinjau pengurus (memperlihatkan nama yang akan tampil publik); beranda sendiri tidak memuatnya. */
  roster?: { roleName: string; names: string[] }[]
  highlight?: Highlight
}) {
  const { church, startsOn, week, menu = [], welcome, agenda = [], devotional = null } = props
  const { birthdays = [], komselCount = 0, branches = [], roster = [], highlight } = props
  const hl = (k: Highlight) => (highlight === k ? HL : '')

  const slots = week
    ? week.services.map((s) => ({ time: s.time, label: s.label }))
    : church.serviceTimes.map((t) => ({
        time: t.startTime,
        label: `${HARI[t.dayOfWeek]}, ${t.label}`,
      }))
  const lead = week?.services.find((s) => s.theme) ?? week?.services[0]
  const songs = week ? boardSongs(week.services) : []
  const live = week?.services.find((s) => s.livestreamUrl)?.livestreamUrl
  const kabar = week?.announcements ?? []
  const hasKabar = kabar.length > 0 || birthdays.length > 0
  const facts = welcome
    ? ([
        ['Pakaian', welcome.dress],
        ['Lamanya', welcome.duration],
        ['Anak', welcome.kids],
        ['Parkir', welcome.access],
      ] as const)
    : []
  const sec = 'flex flex-col gap-[0.6667rem] px-[1.1111rem] pt-[1.5556rem]'
  const h2 = 'text-px22 font-extrabold leading-tight'

  return (
    <div data-home className="mx-auto flex max-w-[26.6667rem] flex-col text-base leading-normal">
      <PublicHeader
        churchName={church.name}
        city={church.city}
        logoMediaId={church.logoMediaId}
        menu={menu}
      />

      <main className="flex flex-col">
        <section
          aria-labelledby="papan"
          className="board-flip mx-[0.7778rem] mt-[0.2222rem] flex flex-col gap-[1rem] rounded-[1.2222rem] bg-board px-[1.1111rem] pb-[1.1111rem] pt-[1.2222rem] text-on-board shadow-[0_1px_0_var(--ll-board-tile),0_10px_24px_-14px_rgb(0_0_0/0.6)]"
        >
          <div className="flex items-end justify-between">
            <div>
              <p className="text-px15 text-board-muted">Minggu ini</p>
              <h1 id="papan" className="num text-px30">
                {sundayShort(startsOn)}
              </h1>
            </div>
            {week?.liturgicalName && (
              <span className="rounded-full bg-accent px-[0.5556rem] py-[0.2222rem] text-px13 font-bold text-on-accent">
                {week.liturgicalName}
              </span>
            )}
          </div>

          {lead && (lead.theme || lead.scriptureRef || lead.preacher) && (
            <div className={`flex flex-col gap-[0.3333rem] ${hl('tema')}`}>
              {lead.theme && (
                <p className="text-px26 font-extrabold leading-tight text-white">{lead.theme}</p>
              )}
              {(lead.scriptureRef || lead.preacher) && (
                <p className="text-px16 text-board-soft">
                  {[lead.scriptureRef, lead.preacher && `dibawakan ${lead.preacher}`]
                    .filter(Boolean)
                    .join(', ')}
                </p>
              )}
            </div>
          )}

          <div className={`stagger grid gap-[0.5556rem] ${slots.length > 1 ? 'grid-cols-2' : ''}`}>
            {slots.map((s) => (
              <div
                key={`${s.label}-${s.time}`}
                className="rounded-[0.7778rem] bg-board-panel p-[0.6667rem]"
              >
                <Glyphs time={s.time} />
                <p className="mt-[0.4444rem] text-px14 text-board-soft">{s.label}</p>
              </div>
            ))}
          </div>

          {songs.length > 0 && (
            <div className={hl('lagu')}>
              <h2 className="mb-[0.3333rem] text-px15 font-normal text-board-muted">
                Lagu pujian minggu ini
              </h2>
              <ol className="flex list-none flex-col gap-[0.3333rem] p-0 text-px16">
                {songs.map((song, i) => (
                  <li key={song} className="flex items-center gap-[0.5556rem]">
                    <span className="tile num h-7 w-[1.4444rem] text-px20" aria-hidden="true">
                      {i + 1}
                    </span>
                    {song}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {(church.address || live) && (
            <div className="flex gap-[0.5556rem]">
              {church.address && (
                <a
                  href={mapsLink(church.address)}
                  rel="noopener noreferrer"
                  className={`${btn} bg-accent text-on-accent`}
                >
                  Petunjuk arah
                </a>
              )}
              {live && (
                <a
                  href={live}
                  rel="noopener noreferrer"
                  className={`${btn} text-on-board ring-2 ring-inset ring-board-muted/50`}
                >
                  Ikut dari rumah
                </a>
              )}
            </div>
          )}
        </section>

        {roster.length > 0 && (
          <section aria-labelledby="petugas" className={`${sec} ${hl('petugas')}`}>
            <h2 id="petugas" className={h2}>
              Petugas Minggu ini
            </h2>
            <ul>
              {roster.map((r) => (
                <li key={r.roleName}>
                  <span className="font-semibold">{r.roleName}:</span> {r.names.join(', ')}
                </li>
              ))}
            </ul>
          </section>
        )}

        {facts.length > 0 && (
          <section aria-labelledby="pertama" className={sec}>
            <h2 id="pertama" className={h2}>
              Baru pertama kali datang?
            </h2>
            <p className="text-muted">Tidak perlu kenal siapa pun. Ini yang biasanya ditanyakan:</p>
            <dl className="grid grid-cols-[96px_1fr] gap-x-[0.6667rem] gap-y-[0.4444rem] text-px16">
              {facts.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="font-bold">{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <Link
              href="/pertama-kali"
              className="inline-flex min-h-[48px] items-center font-semibold text-primary"
            >
              Selengkapnya, dan kenalan dengan kami
            </Link>
          </section>
        )}

        {agenda.length > 0 && (
          <section aria-labelledby="pekan" className={sec}>
            <h2 id="pekan" className={h2}>
              Pekan ini
            </h2>
            <ul className="stagger">
              {agenda.map((a) => (
                <li
                  key={a.id}
                  className="flex items-baseline gap-[0.7778rem] border-b border-line py-[0.6667rem] last:border-0"
                >
                  <span className="num w-[3rem] flex-none text-px22 text-primary">
                    {dayLabelShort(a.date)}
                  </span>
                  <div>
                    <p className="font-bold">{a.title}</p>
                    <p className="text-px15 text-muted">
                      {[jam(a.time), a.location].filter(Boolean).join(', ')}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {devotional && (
          <section aria-labelledby="renungan" className={sec}>
            <h2 id="renungan" className={h2}>
              Renungan hari ini
            </h2>
            <div className="flex flex-col gap-[0.5556rem] rounded-[1rem] bg-card p-[1rem]">
              <Link
                href={`/renungan/${devotional.id}`}
                className="text-px19 font-extrabold leading-snug"
              >
                {devotional.title}
              </Link>
              {devotional.verseRef && <p className="text-px15 text-muted">{devotional.verseRef}</p>}
              {devotional.excerpt && <p>{devotional.excerpt}</p>}
              <div className="flex gap-[0.5556rem]">
                <Dengarkan
                  text={devotional.speech}
                  className={`${btn} bg-primary text-on-primary`}
                />
                <a
                  href={devotional.waUrl}
                  rel="noopener noreferrer"
                  className={`${btn} bg-soft text-on-soft`}
                >
                  Bagikan ke WA
                </a>
              </div>
            </div>
          </section>
        )}

        {hasKabar && (
          <section aria-labelledby="kabar" className={`${sec} ${hl('kabar')}`}>
            <h2 id="kabar" className={h2}>
              Kabar jemaat
            </h2>
            {kabar.map((k, i) => (
              <div
                key={i}
                className={`border-l-4 py-[0.2222rem] pl-[0.7778rem] ${KABAR[k.kind].border}`}
              >
                <p className="text-px15 text-muted">{KABAR[k.kind].label}</p>
                <p className="font-bold">{k.text}</p>
              </div>
            ))}
            {birthdays.length > 0 && (
              <div className="border-l-4 border-accent py-[0.2222rem] pl-[0.7778rem]">
                <p className="text-px15 text-muted">Berulang tahun pekan ini</p>
                <p className="font-bold">{birthdays.join(', ')}</p>
              </div>
            )}
          </section>
        )}

        <section aria-label="Komsel dan pelayanan" className={sec}>
          {komselCount > 0 && (
            <div className="flex flex-col gap-[0.5556rem] rounded-[1rem] bg-board p-[1rem] text-on-board">
              <h2 className="text-px20 font-extrabold">
                Ada {komselCount} komsel{church.city && ` di ${church.city}`}
              </h2>
              <p className="text-px16 text-board-soft">
                Kelompok kecil yang bertemu rutin di rumah-rumah jemaat. Pilih yang dekat rumah.
              </p>
              <Link href="/komsel" className={`${btn} flex-none bg-accent text-on-accent`}>
                Cari komsel terdekat
              </Link>
            </div>
          )}
          <div className="grid grid-cols-2 gap-[0.6667rem]">
            {church.officeWa ? (
              <a
                href={`https://wa.me/${church.officeWa}?text=${encodeURIComponent('Halo, saya ingin ikut melayani.')}`}
                rel="noopener noreferrer"
                className={BTN_SECONDARY}
              >
                Ingin ikut melayani
              </a>
            ) : (
              <Link href="/ajukan" className={BTN_SECONDARY}>
                Ingin ikut melayani
              </Link>
            )}
            <Link href="/doa" className={BTN_SECONDARY}>
              Minta didoakan
            </Link>
          </div>
        </section>
      </main>

      <PublicFooter
        churchName={church.name}
        city={church.city}
        address={church.address}
        officeHours={church.officeHours}
        officeWa={church.officeWa}
        branches={branches}
      />
    </div>
  )
}
