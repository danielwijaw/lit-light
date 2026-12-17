import Link from 'next/link'
import { connection } from 'next/server'
import { getChurchProfile } from '@/lib/data/church'
import {
  getQris,
  lastChannelChange,
  getVisibility,
  listChannels,
  listSummaries,
} from '@/lib/data/giving'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { qrDataUrl } from '@/lib/giving/qris'
import { monthLabel, rupiah } from '@/lib/finance/schema'

const TGL = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

/** Halaman publik Keuangan & persembahan. Tidak masuk cache bersama (rekening bisa berubah kapan saja). */
export async function KeuanganContent({ viaLink = false }: { viaLink?: boolean }) {
  await connection()
  const branchId = await getPrimaryBranchId()
  const church = await getChurchProfile()
  const visibility = branchId ? await getVisibility(branchId) : 'sembunyi'
  const shown = visibility === 'publik' || (visibility === 'tautan' && viaLink)
  if (!branchId || !church || !shown) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Halaman tidak ditemukan</h1>
        <Link className="underline" href="/">
          Kembali ke beranda
        </Link>
      </main>
    )
  }
  const [channels, summaries, changed, qris] = await Promise.all([
    listChannels(branchId),
    listSummaries(branchId, 6),
    lastChannelChange(branchId),
    getQris(branchId),
  ])
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-16 text-lg">
      <h1 className="text-3xl font-semibold text-primary">Keuangan &amp; persembahan</h1>
      <p className="rounded-2xl bg-card p-5">Tamu tidak perlu memberi. Kami senang Anda hadir.</p>

      <section aria-labelledby="memberi" className="flex flex-col gap-3">
        <h2 id="memberi" className="text-2xl font-semibold text-primary">
          Cara memberi
        </h2>
        {qris && (
          <div className="rounded-2xl bg-card p-4">
            <p className="font-semibold">QRIS</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- data URI buatan server, tidak perlu optimasi */}
            <img
              src={qrDataUrl(qris.payload)}
              alt={`Kode QRIS ${qris.merchant}`}
              width={240}
              height={240}
            />
            <p>
              Pastikan penerima: <strong>{qris.merchant}</strong>
              {qris.city ? `, ${qris.city}` : ''}
            </p>
          </div>
        )}
        {channels.length === 0 && !qris ? (
          <p>Persembahan dapat diberikan langsung saat ibadah.</p>
        ) : channels.length === 0 ? null : (
          <>
            <ul className="flex flex-col gap-3">
              {channels.map((c) => (
                <li key={c.id} className="rounded-2xl bg-card p-4">
                  <p className="font-semibold">{c.bank}</p>
                  <p className="text-xl">{c.number}</p>
                  <p>a.n. {c.holder}</p>
                  {c.note && <p>{c.note}</p>}
                </li>
              ))}
            </ul>
            <p>Pastikan nama penerima sesuai: {church.name}.</p>
            {changed && (
              <p className="text-base">Terakhir diubah {TGL.format(new Date(changed))}.</p>
            )}
          </>
        )}
        <p className="text-base">
          Gereja tidak pernah meminta persembahan lewat pesan pribadi. Ragu? Tanyakan langsung
          kepada pengurus.
        </p>
      </section>

      <section aria-labelledby="laporan" className="flex flex-col gap-4">
        <h2 id="laporan" className="text-2xl font-semibold text-primary">
          Ringkasan bulanan
        </h2>
        {summaries.length === 0 ? (
          <p>Ringkasan belum diterbitkan.</p>
        ) : (
          summaries.map((s) => (
            <article key={s.period} className="rounded-2xl bg-card p-5">
              <h3 className="text-xl font-semibold">{monthLabel(s.period)}</h3>
              <p>
                Masuk {rupiah(s.totals.masuk)} · Keluar {rupiah(s.totals.keluar)}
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
                <ul className="mt-3 list-disc pl-6">
                  {s.stories.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              )}
            </article>
          ))
        )}
      </section>
    </main>
  )
}
