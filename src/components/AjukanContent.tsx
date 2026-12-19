import Link from 'next/link'
import { connection } from 'next/server'
import { submitRequestAction } from '@/app/ajukan/actions'
import { getStatusByToken, listTypes } from '@/lib/data/services'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { isTokenShape } from '@/lib/devices/token'
import { STATUS_LABELS } from '@/lib/services/schema'
import { PageHeader } from './PageHeader'

const input =
  'mt-1.5 min-h-[52px] w-full rounded-[0.7778rem] border border-line bg-white px-[0.8889rem] py-3 font-normal'
const TANGGAL = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const GALAT: Record<string, string> = {
  isian:
    'Ada isian yang belum tepat. Nama dan nomor WhatsApp wajib, persetujuan harus dicentang, dan jangan menulis nomor KTP/KK.',
  layanan: 'Layanan ini belum aktif. Silakan hubungi gereja.',
  ramai: 'Sedang ramai. Coba lagi sebentar lagi.',
}

/** Satu halaman: kisi jenis layanan (tautan biasa), catatan jenis terpilih, lalu formulir. Tanpa data pribadi di URL. */
export async function Ajukan({ jenis, galat }: { jenis?: string; galat?: string }) {
  await connection()
  const branchId = await getPrimaryBranchId()
  const types = branchId ? await listTypes(branchId, true) : []
  const type = types.find((t) => t.id === jenis) ?? types[0]
  return (
    <main className="mx-auto max-w-[26.6667rem] pb-8 text-base">
      <PageHeader title="Ajukan pelayanan" />
      <section className="stagger flex flex-col gap-2 px-[1.1111rem] pb-2 pt-4">
        <h1 className="text-px28 font-extrabold leading-tight">
          Pelayanan apa yang Bapak/Ibu butuhkan?
        </h1>
        <p className="text-px16 text-muted">
          Tidak perlu membuat akun. Pengurus akan menghubungi untuk langkah berikutnya.
        </p>
      </section>
      {!type ? (
        <p className="px-[1.1111rem] pt-4">
          Belum ada layanan yang dibuka. Silakan hubungi gereja langsung.
        </p>
      ) : (
        <>
          <nav aria-label="Jenis layanan" className="grid grid-cols-2 gap-2.5 px-[1.1111rem] py-3">
            {types.map((t) => (
              <Link
                key={t.id}
                href={`/ajukan?jenis=${t.id}`}
                aria-current={t.id === type.id ? 'page' : undefined}
                className={`press-sm flex min-h-[56px] items-center justify-center rounded-2xl border px-3 py-2 text-center text-px16 font-semibold leading-tight ${
                  t.id === type.id
                    ? 'border-2 border-primary bg-primary text-on-primary'
                    : 'border-line bg-white'
                }`}
              >
                {t.name}
              </Link>
            ))}
          </nav>
          <section
            aria-labelledby="catatan"
            className="mx-[1.1111rem] mt-1 flex flex-col gap-1 rounded-2xl bg-soft px-4 py-3.5 text-px15 text-on-soft"
          >
            <h2 id="catatan" className="text-px16 font-bold">
              {type.name}
            </h2>
            {type.description && <p>{type.description}</p>}
            {type.leadDays > 0 && <p>Ajukan paling lambat {type.leadDays} hari sebelumnya.</p>}
            {type.checklist.length > 0 && (
              <>
                <p className="font-semibold">Yang perlu disiapkan:</p>
                <ul className="list-disc pl-6">
                  {type.checklist.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
                <p>
                  Dokumen cukup dibawa dan diperlihatkan kepada pengurus. Jangan mengirim foto atau
                  nomor KTP/KK lewat formulir ini.
                </p>
              </>
            )}
          </section>
          <form action={submitRequestAction} className="flex flex-col gap-4 px-[1.1111rem] py-4">
            {galat && (
              <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
                {GALAT[galat] ?? 'Terjadi kesalahan.'}
              </p>
            )}
            <input type="hidden" name="typeId" value={type.id} />
            <div aria-hidden className="absolute -left-[9999px]">
              <label>
                Jangan diisi
                <input name="website" tabIndex={-1} autoComplete="off" />
              </label>
            </div>
            <label className="font-semibold">
              Nama Bapak/Ibu
              <input
                name="applicantName"
                required
                maxLength={80}
                placeholder="Nama lengkap"
                autoComplete="name"
                className={input}
              />
            </label>
            <label className="font-semibold">
              Nomor WhatsApp
              <input
                name="wa"
                type="tel"
                required
                maxLength={25}
                placeholder="08…"
                autoComplete="tel"
                className={input}
              />
            </label>
            {type.kind === 'anak' && (
              <>
                <label className="font-semibold">
                  Nama lengkap anak
                  <input name="childName" required maxLength={120} className={input} />
                </label>
                <label className="font-semibold">
                  Tanggal lahir anak
                  <input name="childBornOn" type="date" required className={input} />
                </label>
              </>
            )}
            {type.questions.map((q, i) => (
              <label key={q} className="font-semibold">
                {q}
                <input name={`a${i}`} maxLength={300} className={input} />
              </label>
            ))}
            <label className="font-semibold">
              Tanggal yang diharapkan
              <input name="preferredDate" type="date" className={input} />
            </label>
            <label className="font-semibold">
              Catatan (boleh dikosongkan)
              <textarea name="details" rows={3} maxLength={1000} className={input} />
            </label>
            <label className="flex min-h-[48px] items-start gap-3 text-px15 leading-snug">
              <input type="checkbox" name="consent" required className="mt-0.5 size-6 shrink-0" />
              <span>
                Saya setuju data ini dipakai pengurus untuk menindaklanjuti pengajuan. Bila
                menyangkut anak, saya orang tua/walinya.
              </span>
            </label>
            <button
              type="submit"
              className="press min-h-[56px] rounded-2xl bg-primary text-base font-bold text-on-primary"
            >
              Kirim pengajuan
            </button>
            <p className="text-center text-px14 text-muted">
              Data hanya bisa dilihat pengurus gereja. Tanpa NIK atau foto KTP.
            </p>
          </form>
        </>
      )}
    </main>
  )
}

/** Status untuk pemohon: hanya jenis, status, dan tanggal. Tanpa nama, WhatsApp, atau isi pengajuan. */
export async function StatusPengajuan({ token, baru }: { token: string; baru: boolean }) {
  await connection()
  const s = isTokenShape(token) ? await getStatusByToken(token) : null
  if (!s)
    return (
      <main className="mx-auto max-w-[26.6667rem] pb-8 text-base">
        <PageHeader title="Ajukan pelayanan" href="/ajukan" />
        <div className="flex flex-col gap-3 px-[1.1111rem] pt-4">
          <h1 className="text-px22 font-extrabold">Pengajuan tidak ditemukan</h1>
          <p>Tautan ini tidak dikenal, atau datanya sudah dihapus sesuai masa simpan.</p>
          <Link className="inline-flex min-h-[48px] items-center underline" href="/ajukan">
            Ajukan layanan
          </Link>
        </div>
      </main>
    )
  return (
    <main className="mx-auto max-w-[26.6667rem] pb-8 text-base">
      <PageHeader title="Ajukan pelayanan" href="/ajukan" />
      <section className="stagger flex flex-col items-center gap-4 px-[1.3333rem] pt-8 text-center">
        {baru && (
          <div
            aria-hidden="true"
            className="pop flex size-[88px] items-center justify-center rounded-full bg-soft text-primary"
          >
            <svg
              width="40"
              height="40"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
          </div>
        )}
        <h1 className="text-px28 font-extrabold leading-tight">
          {baru ? 'Terima kasih, pengajuan sudah kami terima' : 'Status pengajuan'}
        </h1>
        {baru && (
          <p role="status" className="text-muted">
            Pengurus akan menghubungi Bapak/Ibu lewat WhatsApp dalam 1–3 hari untuk memastikan
            jadwal. Simpan tautan halaman ini untuk melihat perkembangannya.
          </p>
        )}
        <p className="text-px20 font-semibold">{s.typeName}</p>
        <p>
          Status: <strong>{STATUS_LABELS[s.status]}</strong>
        </p>
        {s.scheduledOn && s.status === 'dijadwalkan' && (
          <p>Dijadwalkan: {TANGGAL.format(new Date(`${s.scheduledOn}T00:00:00Z`))}</p>
        )}
        {baru && (
          <>
            <p className="rounded-[0.7778rem] bg-soft px-4 py-3.5 text-px16">
              Mau dapat kabar di HP?{' '}
              <Link href="/notifikasi" className="font-bold underline">
                Nyalakan notifikasi
              </Link>{' '}
              untuk status pengajuan ini.
            </p>
            <Link
              href="/"
              className="press flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-primary font-bold text-on-primary"
            >
              Kembali ke beranda
            </Link>
          </>
        )}
      </section>
    </main>
  )
}
