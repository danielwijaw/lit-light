import Link from 'next/link'
import { connection } from 'next/server'
import { getChurchProfile } from '@/lib/data/church'
import { getSiteChrome } from '@/lib/data/site'
import {
  getQris,
  lastChannelChange,
  getVisibility,
  listChannels,
  listSummaries,
} from '@/lib/data/giving'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { qrDataUrl } from '@/lib/giving/qris'
import { monthLabel, rupiah, rupiahRingkas } from '@/lib/finance/schema'
import { CopyButton } from './CopyButton'
import { PageIntro } from './PageHeader'
import { PublicHeader } from './PublicHeader'
import { BTN_SECONDARY, PAGE } from './ui'

const TGL = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/** Lebar batang per kelipatan 5%: kelas statis karena CSP melarang atribut style. */
const PCT = [
  'w-[0%]',
  'w-[5%]',
  'w-[10%]',
  'w-[15%]',
  'w-[20%]',
  'w-[25%]',
  'w-[30%]',
  'w-[35%]',
  'w-[40%]',
  'w-[45%]',
  'w-[50%]',
  'w-[55%]',
  'w-[60%]',
  'w-[65%]',
  'w-[70%]',
  'w-[75%]',
  'w-[80%]',
  'w-[85%]',
  'w-[90%]',
  'w-[95%]',
  'w-[100%]',
]

/** Halaman publik Keuangan & persembahan. Tidak masuk cache bersama (rekening bisa berubah kapan saja). */
export async function KeuanganContent({ viaLink = false }: { viaLink?: boolean }) {
  await connection()
  const branchId = await getPrimaryBranchId()
  const [church, site] = await Promise.all([getChurchProfile(), getSiteChrome()])
  const visibility = branchId ? await getVisibility(branchId) : 'sembunyi'
  const shown = visibility === 'publik' || (visibility === 'tautan' && viaLink)
  if (!branchId || !church || !shown) {
    return (
      <>
        <PublicHeader {...site} />
        <main className={PAGE}>
          <PageIntro title="Halaman tidak ditemukan">
            Halaman keuangan belum dibuka untuk umum.
          </PageIntro>
          <Link className={`${BTN_SECONDARY} self-start`} href="/">
            Ke beranda
          </Link>
        </main>
      </>
    )
  }
  const [channels, summaries, changed, qris] = await Promise.all([
    listChannels(branchId),
    listSummaries(branchId, 6),
    lastChannelChange(branchId),
    getQris(branchId),
  ])
  const [latest, ...older] = summaries
  const ghost = `${BTN_SECONDARY} w-full`
  const keluar = latest?.totals.keluar ?? 0
  return (
    <>
      <PublicHeader {...site} />
      <main className="flex flex-col pb-8 text-base">
        <div className="stagger px-[1.1111rem] pt-2">
          <PageIntro title="Keuangan dan persembahan">
            Kami melaporkan pemakaian dana setiap bulan supaya jemaat tahu persembahannya dipakai
            untuk apa.
          </PageIntro>
        </div>

        {latest ? (
          <section
            aria-labelledby="laporan"
            className="mx-[0.7778rem] mt-5 flex flex-col gap-3.5 rounded-[1.1111rem] border-2 border-line px-[1rem] py-[1.1111rem]"
          >
            <h2 id="laporan" className="font-extrabold">
              Laporan {monthLabel(latest.period)}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-px14 text-muted">Masuk</p>
                <p className="num text-px30">{rupiahRingkas(latest.totals.masuk)}</p>
              </div>
              <div>
                <p className="text-px14 text-muted">Dipakai</p>
                <p className="num text-px30">{rupiahRingkas(keluar)}</p>
              </div>
            </div>
            {latest.totals.keluarByCategory.length > 0 && (
              <ul className="flex flex-col gap-2.5 text-px15">
                {latest.totals.keluarByCategory.map((c) => {
                  const pct = keluar > 0 ? Math.round((c.total / keluar) * 100) : 0
                  return (
                    <li key={c.name}>
                      <div className="flex justify-between gap-3">
                        <span>{c.name}</span>
                        <b>{pct}%</b>
                      </div>
                      <div role="presentation" className="h-3 rounded-md bg-soft">
                        <div
                          className={`h-3 rounded-md bg-primary ${PCT[Math.min(20, Math.round(pct / 5))]}`}
                        />
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            <p className="text-px14 text-muted">
              Diterbitkan bendahara
              {latest.publishedAt ? `, ${TGL.format(new Date(latest.publishedAt))}` : ''}. Laporan
              lengkap dibacakan di rapat jemaat.
            </p>
          </section>
        ) : (
          <p className="mx-[1.1111rem] mt-5">Ringkasan belum diterbitkan.</p>
        )}

        {latest && (latest.stories.length > 0 || latest.photo) && (
          <section aria-labelledby="dipakai" className="flex flex-col gap-3 px-[1.1111rem] pt-6">
            <h2 id="dipakai" className="text-px21 font-extrabold">
              Bulan lalu, persembahan dipakai untuk
            </h2>
            {latest.photo && (
              <figure>
                {/* eslint-disable-next-line @next/next/no-img-element -- sudah WebP dan diperkecil di server */}
                <img
                  src={`/media/${latest.photo.mediaId}`}
                  alt={latest.photo.alt}
                  width={latest.photo.width}
                  height={latest.photo.height}
                  loading="lazy"
                  className="h-auto w-full rounded-[1.1111rem]"
                />
              </figure>
            )}
            <ul className="flex flex-col gap-3 text-px16">
              {latest.stories.map((t, i) => (
                <li key={i} className="border-l-4 border-primary pl-3">
                  {t}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section
          aria-labelledby="memberi"
          className="mx-[0.7778rem] mt-7 flex flex-col gap-3.5 rounded-[1.1111rem] bg-card px-[1rem] py-[1.1111rem]"
        >
          <h2 id="memberi" className="text-px21 font-extrabold">
            Cara memberi
          </h2>
          <p className="text-px16 text-muted">
            Bisa di kotak persembahan saat ibadah, atau lewat cara berikut.
          </p>
          {qris && (
            <div className="flex flex-col items-center gap-2.5 rounded-2xl bg-white p-4">
              {/* eslint-disable-next-line @next/next/no-img-element -- data URI buatan server, tidak perlu optimasi */}
              <img
                src={qrDataUrl(qris.payload)}
                alt={`Kode QRIS ${qris.merchant}`}
                width={180}
                height={180}
              />
              <p className="text-center text-px15">
                <b>
                  QRIS a.n. <span>{qris.merchant}</span>
                </b>
                {qris.city ? `, ${qris.city}` : ''}
                <br />
                <span className="text-muted">NMID {qris.nmid}</span>
              </p>
              <a
                href={qrDataUrl(qris.payload)}
                download="qris-gereja.gif"
                className={`${ghost} w-full`}
              >
                Unduh QRIS
              </a>
            </div>
          )}
          {channels.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-2.5 rounded-2xl bg-white p-4"
            >
              <p className="text-px15">
                <b>
                  {c.bank} {c.number}
                </b>
                <br />
                <span className="text-muted">a.n. {c.holder}</span>
                {c.note && (
                  <>
                    <br />
                    <span className="text-muted">{c.note}</span>
                  </>
                )}
              </p>
              <CopyButton text={c.number} className={ghost} />
            </div>
          ))}
          {channels.length === 0 && !qris && (
            <p>Persembahan dapat diberikan langsung saat ibadah.</p>
          )}
          <div className="border-l-4 border-accent py-0.5 pl-3 text-px15 text-muted">
            <b>Pastikan penerimanya benar.</b> Nama penerima harus{' '}
            {qris ? `"${qris.merchant}"` : `"${church.name}"`}. Gereja tidak pernah meminta
            persembahan lewat pesan pribadi. Ragu? Tanyakan langsung kepada pengurus.
            {changed && <> Terakhir diubah {TGL.format(new Date(changed))}.</>}
          </div>
        </section>

        {older.length > 0 && (
          <details className="mx-[1.1111rem] mt-6">
            <summary className="flex min-h-[48px] cursor-pointer items-center text-px17 font-bold">
              Laporan sebelumnya
            </summary>
            <div className="flex flex-col gap-3 pt-2">
              {older.map((s) => (
                <article key={s.period} className="rounded-2xl bg-card p-4 text-px15">
                  <h3 className="font-extrabold">{monthLabel(s.period)}</h3>
                  <p>
                    Masuk {rupiah(s.totals.masuk)} · Dipakai {rupiah(s.totals.keluar)}
                  </p>
                  {s.totals.keluarByCategory.length > 0 && (
                    <ul className="mt-2">
                      {s.totals.keluarByCategory.map((c) => (
                        <li key={c.name} className="flex justify-between">
                          <span>{c.name}</span>
                          <span>{rupiah(c.total)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {s.stories.length > 0 && (
                    <ul className="mt-2 list-disc pl-6">
                      {s.stories.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
          </details>
        )}

        <p className="mx-[1.1111rem] mt-6 text-px16 text-muted">
          Tamu tidak perlu memberi. Kami senang Bapak/Ibu hadir.
        </p>
      </main>
    </>
  )
}
