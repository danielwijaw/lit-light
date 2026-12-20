import Link from 'next/link'
import { BTN_PRIMARY, BTN_SECONDARY } from '@/components/ui'
import {
  CONTACT_URL,
  CONTRIBUTING_URL,
  DEMO_URL,
  GITHUB_URL,
  INSTALL_URL,
  ISSUES_URL,
  LICENSE_URL,
  SUPPORT_URL,
  sendToPastorUrl,
  siteUrl,
} from '@/lib/landing/links'
import { FAQ, GUEST_LEADS, NOT_YET, OUTPUTS, ROLES, RULES, START_PATHS, STORY } from './content'
import { Phone, Shot } from './Shot'

const WRAP = 'mx-auto w-full max-w-[75rem] px-5 sm:px-8'
const H2 = 'text-[1.9rem] font-extrabold leading-[1.08] tracking-tight text-ink sm:text-[2.6rem]'
const EXT = { target: '_blank', rel: 'noopener noreferrer' } as const
const TEXT_LINK = 'font-semibold text-primary underline underline-offset-4 decoration-2'

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={`flex min-h-[48px] items-center gap-2.5 whitespace-nowrap text-px20 font-extrabold tracking-tight ${light ? 'text-on-board' : 'text-ink'}`}
    >
      <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden>
        <rect width="32" height="32" rx="8" fill="#FBF7F0" />
        <path
          d="M16 5c2.6 3 3.6 5 3.6 7.2A3.6 3.6 0 0 1 16 15.8a3.6 3.6 0 0 1-3.6-3.6C12.4 10 13.4 8 16 5Z"
          fill="#E8A33D"
        />
        <path d="M11 18h10l-1.2 8H12.2L11 18Z" fill="#8A5A36" />
      </svg>
      Lit Light
    </Link>
  )
}

/** Cap karet: tanda status yang jujur (pra-rilis), bukan hiasan. */
export function Stamp({ children, className = '' }: { children: string; className?: string }) {
  return (
    <span
      className={`num inline-block -rotate-3 rounded-md border-[3px] border-[#b3261e] px-3 py-1 text-px20 uppercase tracking-[0.08em] text-[#b3261e] ${className}`}
    >
      {children}
    </span>
  )
}

function Masthead() {
  return (
    <header className="border-b-[3px] border-double border-ink bg-surface">
      <div className={`${WRAP} flex items-center justify-between gap-3`}>
        <Logo />
        <p className="hidden text-px14 font-semibold text-muted md:block">
          Warta untuk pengurus gereja kecil · Edisi pra-rilis · 20 Desember 2026
        </p>
        <div className="flex items-center gap-1">
          <a
            href={GITHUB_URL}
            {...EXT}
            className="flex min-h-[48px] items-center px-3 font-semibold text-ink underline underline-offset-4"
          >
            GitHub
          </a>
          <a href={DEMO_URL} {...EXT} className={`${BTN_PRIMARY} !min-h-[44px] whitespace-nowrap`}>
            Lihat demo
          </a>
        </div>
      </div>
    </header>
  )
}

function Hero() {
  return (
    <section aria-labelledby="judul" className="overflow-hidden">
      <div
        className={`${WRAP} grid items-end gap-10 pt-10 sm:pt-16 lg:grid-cols-[1.25fr_0.75fr] lg:gap-14`}
      >
        <div className="pb-10 sm:pb-16">
          <h1
            id="judul"
            className="text-[2.45rem] font-extrabold leading-[1.02] tracking-[-0.03em] text-ink sm:text-[3.6rem] xl:text-[4.4rem]"
          >
            Isi sekali tiap minggu. Situs, warta, WhatsApp, dan slide gereja langsung jadi.
          </h1>
          <p className="mt-6 max-w-[34rem] text-px19 text-muted">
            Lit Light adalah aplikasi gereja berbahasa Indonesia untuk gereja kecil. Sekretariat
            mengisi satu kali; jemaat tinggal membuka.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href={DEMO_URL} {...EXT} className={BTN_PRIMARY}>
              Lihat demo
            </a>
            <a href={GITHUB_URL} {...EXT} className={TEXT_LINK}>
              Baca kodenya di GitHub
            </a>
          </div>
          <p className="mt-6 text-px15 text-muted">
            Gratis. Kodenya terbuka (MIT). Datanya tetap di gereja Anda.
          </p>
        </div>
        <div className="relative mx-auto w-full max-w-[19rem] lg:mx-0 lg:max-w-none lg:justify-self-end">
          <Stamp className="absolute -left-3 top-8 z-10 bg-surface/90 sm:-left-8">Pra-rilis</Stamp>
          <Phone
            name="beranda"
            crop="max-h-[31rem] sm:max-h-[36rem]"
            sizes="(min-width: 1024px) 22rem, 19rem"
            priority
            className="mx-auto w-[17.5rem] sm:w-[20rem] lg:mr-0"
          />
        </div>
      </div>
    </section>
  )
}

function Board() {
  return (
    <section aria-labelledby="papan" className="bg-board text-on-board">
      <div className={`${WRAP} py-14 sm:py-20`}>
        <div className="grid gap-6 lg:grid-cols-[0.7fr_1.3fr] lg:gap-14">
          <div>
            <h2
              id="papan"
              className="text-[1.9rem] font-extrabold leading-[1.08] tracking-tight sm:text-[2.6rem]"
            >
              Satu papan, empat keluaran.
            </h2>
            <p className="mt-4 text-px17 text-board-soft">
              Semua di bawah ini adalah tangkapan layar asli dari aplikasi demo, dibuat dari satu
              kali pengisian.
            </p>
          </div>
          <ol className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-4">
            {OUTPUTS.map((o, i) => (
              <li key={o.name} className="flex flex-col">
                <div className="flex flex-1 items-end">
                  {i === 0 && (
                    <Phone
                      name="beranda"
                      crop="max-h-[15rem]"
                      sizes="12rem"
                      className="w-full !border-board-tile"
                    />
                  )}
                  {i === 1 && (
                    <Phone
                      name="warta"
                      crop="max-h-[15rem]"
                      sizes="12rem"
                      className="w-full !border-board-tile"
                    />
                  )}
                  {i === 2 && (
                    <div className="w-full overflow-hidden rounded-xl bg-white">
                      <Shot
                        name="admin"
                        sizes="12rem"
                        className="h-auto w-[185%] max-w-none -translate-x-[22%] -translate-y-[16%]"
                      />
                    </div>
                  )}
                  {i === 3 && (
                    <Shot name="tayang" sizes="12rem" className="h-auto w-full rounded-xl" />
                  )}
                </div>
                <h3 className="mt-3 text-px17 font-extrabold">{o.name}</h3>
                <p className="mt-1 text-px14 text-board-soft">{o.note}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}

function Story() {
  return (
    <section aria-labelledby="cerita" className="border-b border-line">
      <div className={`${WRAP} grid gap-8 py-16 sm:py-24 lg:grid-cols-[0.7fr_1.3fr] lg:gap-14`}>
        <h2 id="cerita" className={H2}>
          Minggu malam, pukul sembilan.
        </h2>
        <div className="max-w-[38rem] font-serif text-[1.2rem] leading-[1.7] text-ink">
          {STORY.map((p) => (
            <p key={p} className="mb-5">
              {p}
            </p>
          ))}
          <p className="font-sans text-px14 text-muted">
            Bu Ratna tokoh rekaan: gambaran pekerjaan mingguan sekretariat, bukan testimoni.
          </p>
        </div>
      </div>
    </section>
  )
}

function Congregation() {
  return (
    <section aria-labelledby="jemaat" className="bg-soft">
      <div
        className={`${WRAP} grid items-center gap-12 py-16 sm:py-24 lg:grid-cols-[1fr_1fr] lg:gap-16`}
      >
        <div>
          <h2 id="jemaat" className={H2}>
            Tamu tidak perlu mengenal siapa pun.
          </h2>
          <p className="mt-5 max-w-xl text-px17 text-muted">
            Yang sudah lama tidak ke gereja jarang butuh ceramah. Mereka ingin tahu jam berapa,
            pakai baju apa, anak dibawa ke mana, dan apakah akan ditanya-tanya. Halaman Pertama kali
            datang menjawab itu sebelum mereka bertanya.
          </p>
          <dl className="mt-8 divide-y divide-ink/15 border-y border-ink/15">
            {GUEST_LEADS.map((g) => (
              <div key={g.lead} className="grid gap-1 py-4 sm:grid-cols-[11rem_1fr] sm:gap-6">
                <dt className="font-extrabold text-ink">{g.lead}</dt>
                <dd className="text-muted">{g.body}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="relative mx-auto flex w-full max-w-[28rem] items-start justify-center gap-4 pb-4">
          <Phone
            name="pertamaKali"
            crop="max-h-[30rem]"
            sizes="14rem"
            className="w-[9.5rem] shrink-0 sm:w-[15rem]"
          />
          <div className="mt-14 flex w-[7rem] shrink-0 flex-col gap-3 sm:w-[9.5rem]">
            <Shot
              name="kartuAyat"
              sizes="10rem"
              className="h-auto w-full rounded-xl shadow-[0_18px_36px_-18px_rgb(0_0_0/0.5)]"
            />
            <p className="text-px13 text-muted">Kartu ayat 9:16, siap dibagikan ke story.</p>
          </div>
        </div>
      </div>
    </section>
  )
}

function Roles() {
  return (
    <section aria-labelledby="peran" className="border-b border-line">
      <div className={`${WRAP} py-16 sm:py-24`}>
        <h2 id="peran" className={H2}>
          Untuk yang melayani di balik layar.
        </h2>
        <p className="mt-4 max-w-2xl text-px17 text-muted">
          Tiap peran hanya melihat yang perlu. Bendahara tidak membuka data jemaat; sekretaris tidak
          mengubah rekening.
        </p>
        <div className="mt-10 grid items-start gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
          <dl className="divide-y divide-ink/15 border-y border-ink/15">
            {ROLES.map((r) => (
              <div key={r.who} className="grid gap-1 py-5 sm:grid-cols-[10rem_1fr] sm:gap-6">
                <dt className="text-px19 font-extrabold text-ink">{r.who}</dt>
                <dd className="text-muted">{r.body}</dd>
              </div>
            ))}
          </dl>
          <figure className="lg:sticky lg:top-6">
            <div className="overflow-hidden rounded-xl border border-ink/20 shadow-[0_24px_48px_-28px_rgb(0_0_0/0.5)]">
              <Shot
                name="admin"
                sizes="(min-width: 1024px) 34rem, 90vw"
                className="h-auto w-full"
              />
            </div>
            <figcaption className="mt-3 text-px14 text-muted">
              Layar yang dipakai sekretaris tiap minggu: teks WhatsApp sudah tersusun, enam langkah
              di bawahnya.
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  )
}

function Rules() {
  return (
    <section id="aman" aria-labelledby="tata" className="bg-board text-on-board">
      <div className={`${WRAP} py-16 sm:py-24`}>
        <h2
          id="tata"
          className="text-[1.9rem] font-extrabold leading-[1.08] tracking-tight sm:text-[2.6rem]"
        >
          Tata tertib: menjaga jemaat, bukan menjaring data.
        </h2>
        <ul className="mt-10 grid gap-x-14 sm:grid-cols-2">
          {RULES.map((r) => (
            <li key={r.lead} className="border-t border-on-board/25 py-5">
              <p className="text-px19 font-extrabold text-accent">{r.lead}</p>
              <p className="mt-1 text-on-board">{r.body}</p>
            </li>
          ))}
        </ul>
        <p className="mt-8 max-w-2xl border-l-4 border-accent pl-4 text-px16 text-board-soft">
          {NOT_YET}
        </p>
      </div>
    </section>
  )
}

function Free() {
  return (
    <section aria-labelledby="gratis" className="border-b border-line">
      <div className={`${WRAP} grid gap-8 py-16 sm:py-24 lg:grid-cols-[1fr_1fr] lg:gap-16`}>
        <h2
          id="gratis"
          className="text-[2.1rem] font-extrabold leading-[1.05] tracking-tight text-ink sm:text-[3rem]"
        >
          Tidak ada kotak persembahan di halaman ini.
        </h2>
        <div className="max-w-xl text-px17 text-muted">
          <p>
            Lit Light gratis, tanpa langganan dan tanpa iklan. Kodenya terbuka dengan lisensi MIT
            dan datanya ada di database gereja sendiri; jika suatu hari ingin pindah, data bisa
            diekspor.
          </p>
          <p className="mt-4">
            Satu-satunya biaya nyata adalah hosting dan nama domain. Bila ingin ikut menopang
            pembuatnya, dukungan bersifat sukarela dan tidak membuka apa pun yang berbayar.
          </p>
          <p className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
            <a href={GITHUB_URL} {...EXT} className={TEXT_LINK}>
              Kode di GitHub
            </a>
            <a href={LICENSE_URL} {...EXT} className={TEXT_LINK}>
              Lisensi MIT
            </a>
            <a href={SUPPORT_URL} {...EXT} className={TEXT_LINK}>
              Traktir pembuatnya
            </a>
          </p>
        </div>
      </div>
    </section>
  )
}

function Start() {
  const hrefs = [DEMO_URL, INSTALL_URL, CONTACT_URL]
  return (
    <section id="mulai" aria-labelledby="mulai-judul" className="bg-soft">
      <div className={`${WRAP} py-16 sm:py-24`}>
        <h2 id="mulai-judul" className={H2}>
          Mulai dari yang paling ringan.
        </h2>
        <ul className="mt-10 divide-y divide-ink/15 border-y border-ink/15">
          {START_PATHS.map((p, i) => (
            <li
              key={p.title}
              className="grid items-center gap-3 py-6 md:grid-cols-[1fr_1.4fr_auto] md:gap-10"
            >
              <h3 className="text-[1.5rem] font-extrabold text-ink">{p.title}</h3>
              <p className="text-muted">{p.note}</p>
              <a href={hrefs[i]} {...EXT} className={i === 0 ? BTN_PRIMARY : BTN_SECONDARY}>
                {p.cta}
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-6 text-px15 text-muted">
          Ingin ikut membangun?{' '}
          <a href={CONTRIBUTING_URL} {...EXT} className={TEXT_LINK}>
            Panduan kontribusi
          </a>
          {' · '}
          <a href={ISSUES_URL} {...EXT} className={TEXT_LINK}>
            Lapor atau usul
          </a>
        </p>
      </div>
    </section>
  )
}

function Faq() {
  return (
    <section id="tanya" aria-labelledby="tanya-judul" className="border-b border-line">
      <div className={`${WRAP} py-16 sm:py-24`}>
        <h2 id="tanya-judul" className={H2}>
          Pertanyaan yang sering muncul.
        </h2>
        <dl className="mt-10 grid gap-x-14 gap-y-0 md:grid-cols-2">
          {FAQ.map((f) => (
            <div key={f.q} className="border-t border-ink/15 py-5">
              <dt className="text-px17 font-extrabold text-ink">{f.q}</dt>
              <dd className="mt-1.5 text-muted">{f.a}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

function Closing() {
  return (
    <section aria-labelledby="penutup" className={WRAP}>
      <div className="grid gap-8 py-16 sm:py-24 lg:grid-cols-[1.2fr_0.8fr] lg:items-end lg:gap-16">
        <div>
          <p
            id="penutup"
            className="max-w-[40rem] text-[1.9rem] font-extrabold leading-[1.1] tracking-tight text-ink sm:text-[2.6rem]"
          >
            “Kamu adalah terang dunia.”
          </p>
          <p className="mt-3 text-px15 text-muted">
            Matius 5:14 (TB © LAI). Pelita kecil untuk gereja kecil.
          </p>
        </div>
        <div className="flex flex-col gap-3">
          <a href={DEMO_URL} {...EXT} className={BTN_PRIMARY}>
            Lihat demo
          </a>
          <a href={sendToPastorUrl(siteUrl())} {...EXT} className={BTN_SECONDARY}>
            Kirim ke Pendeta lewat WhatsApp
          </a>
        </div>
      </div>
    </section>
  )
}

function Colophon() {
  const link =
    'inline-flex min-h-[48px] items-center font-semibold text-ink underline underline-offset-4'
  return (
    <footer className="border-t-[3px] border-double border-ink">
      <div
        className={`${WRAP} flex flex-col gap-6 py-8 sm:flex-row sm:items-start sm:justify-between`}
      >
        <div className="max-w-md">
          <Logo />
          <p className="text-px14 text-muted">
            Edisi pra-rilis, 20 Desember 2026. Diset dengan Plus Jakarta Sans, Literata, dan Barlow
            Condensed. Halaman ini tidak memakai cookie atau pelacak. Kode MIT; konten bawaan CC BY
            4.0.
          </p>
        </div>
        <nav aria-label="Tautan kaki" className="flex flex-wrap gap-x-6">
          <a href={GITHUB_URL} {...EXT} className={link}>
            GitHub
          </a>
          <a href={INSTALL_URL} {...EXT} className={link}>
            Panduan memasang
          </a>
          <a href={CONTACT_URL} {...EXT} className={link}>
            Pembuat
          </a>
          <a href={SUPPORT_URL} {...EXT} className={link}>
            Dukung
          </a>
        </nav>
      </div>
    </footer>
  )
}

export function LandingPage() {
  const site = siteUrl()
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'SoftwareApplication',
        name: 'Lit Light',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web',
        inLanguage: 'id',
        description:
          'Aplikasi gereja open source untuk gereja kecil di Indonesia: isi sekali tiap minggu, jadi situs, warta, teks WhatsApp, dan slide.',
        url: site,
        license: LICENSE_URL,
        codeRepository: GITHUB_URL,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'IDR' },
      },
      { '@type': 'WebSite', name: 'Lit Light', url: site, inLanguage: 'id' },
    ],
  }
  return (
    <>
      <a
        href="#isi"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-3 focus:text-on-primary"
      >
        Lewati ke isi
      </a>
      <Masthead />
      <main id="isi">
        <Hero />
        <Board />
        <Story />
        <Congregation />
        <Roles />
        <Rules />
        <Free />
        <Start />
        <Faq />
        <Closing />
      </main>
      <Colophon />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
    </>
  )
}
