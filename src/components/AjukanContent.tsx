import Link from 'next/link'
import { connection } from 'next/server'
import { submitRequestAction } from '@/app/ajukan/actions'
import { getStatusByToken, getType, listTypes } from '@/lib/data/services'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { isTokenShape } from '@/lib/devices/token'
import { STATUS_LABELS } from '@/lib/services/schema'

const input = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-4'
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

/** Daftar jenis layanan yang dibuka gereja. Tidak memuat data pribadi. */
export async function AjukanList() {
  await connection()
  const branchId = await getPrimaryBranchId()
  const types = branchId ? await listTypes(branchId, true) : []
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <h1 className="text-3xl font-semibold text-primary">Ajukan layanan</h1>
      <p>
        Pilih layanan yang Anda butuhkan. Pengurus akan menghubungi Anda lewat WhatsApp. Tidak perlu
        masuk atau membuat akun.
      </p>
      {types.length === 0 ? (
        <p>Belum ada layanan yang dibuka. Silakan hubungi gereja langsung.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {types.map((t) => (
            <li key={t.id}>
              <Link
                href={`/ajukan/${t.id}`}
                className="flex min-h-12 flex-col gap-1 rounded-2xl bg-card p-4"
              >
                <span className="text-xl font-semibold text-primary">{t.name}</span>
                {t.description && <span>{t.description}</span>}
                {t.leadDays > 0 && (
                  <span className="text-sm">
                    Ajukan paling lambat {t.leadDays} hari sebelumnya.
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}

/** Formulir satu jenis layanan. Pertanyaan tambahan mengikuti pengaturan gereja. */
export async function AjukanForm({ id, galat }: { id: string; galat?: string }) {
  await connection()
  const branchId = await getPrimaryBranchId()
  const type = branchId ? await getType(branchId, id) : null
  if (!type || !type.active) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Layanan tidak ditemukan</h1>
        <Link className="underline" href="/ajukan">
          Lihat daftar layanan
        </Link>
      </main>
    )
  }
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <Link className="underline" href="/ajukan">
        Semua layanan
      </Link>
      <h1 className="text-3xl font-semibold text-primary">{type.name}</h1>
      {type.description && <p>{type.description}</p>}
      {type.checklist.length > 0 && (
        <section aria-labelledby="syarat" className="rounded-2xl bg-card p-4">
          <h2 id="syarat" className="text-lg font-semibold">
            Yang perlu disiapkan
          </h2>
          <ul className="list-disc pl-6">
            {type.checklist.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <p className="mt-2 text-sm">
            Dokumen cukup dibawa dan diperlihatkan kepada pengurus. Jangan mengirim foto atau nomor
            KTP/KK lewat formulir ini.
          </p>
        </section>
      )}
      {galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      <form action={submitRequestAction} className="flex flex-col gap-4">
        <input type="hidden" name="typeId" value={type.id} />
        <div aria-hidden className="absolute -left-[9999px]">
          <label>
            Jangan diisi
            <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Nama Anda</span>
          <input
            name="applicantName"
            required
            maxLength={80}
            className={input}
            autoComplete="name"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Nomor WhatsApp</span>
          <input
            name="wa"
            type="tel"
            required
            maxLength={25}
            className={input}
            autoComplete="tel"
          />
        </label>
        {type.questions.map((q, i) => (
          <label key={q} className="flex flex-col gap-1">
            <span className="font-semibold">{q}</span>
            <input name={`a${i}`} maxLength={300} className={input} />
          </label>
        ))}
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Keterangan tambahan (opsional)</span>
          <textarea name="details" rows={4} maxLength={1000} className={input} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Tanggal yang diharapkan (opsional)</span>
          <input name="preferredDate" type="date" className={input} />
        </label>
        <label className="flex min-h-12 items-start gap-3">
          <input type="checkbox" name="consent" required className="mt-1 size-6" />
          <span>
            Saya menyetujui gereja memakai data ini untuk memproses pengajuan. Bila data ini tentang
            anak, saya adalah orang tua atau walinya.
          </span>
        </label>
        <button
          type="submit"
          className="min-h-12 self-start rounded-xl bg-primary px-8 text-on-primary"
        >
          Kirim pengajuan
        </button>
      </form>
    </main>
  )
}

/** Status untuk pemohon: hanya jenis, status, dan tanggal. Tanpa nama, WhatsApp, atau isi pengajuan. */
export async function StatusPengajuan({ token, baru }: { token: string; baru: boolean }) {
  await connection()
  const s = isTokenShape(token) ? await getStatusByToken(token) : null
  if (!s)
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Pengajuan tidak ditemukan</h1>
        <p>Tautan ini tidak dikenal, atau datanya sudah dihapus sesuai masa simpan.</p>
        <Link className="underline" href="/ajukan">
          Ajukan layanan
        </Link>
      </main>
    )
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-6 py-12">
      <h1 className="text-3xl font-semibold text-primary">Status pengajuan</h1>
      {baru && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          Pengajuan Anda sudah kami terima. Simpan tautan halaman ini untuk melihat perkembangannya.
          Pengurus akan menghubungi Anda lewat WhatsApp.
        </p>
      )}
      <p className="text-xl font-semibold">{s.typeName}</p>
      <p>
        Status: <strong>{STATUS_LABELS[s.status]}</strong>
      </p>
      {s.scheduledOn && s.status === 'dijadwalkan' && (
        <p>Dijadwalkan: {TANGGAL.format(new Date(`${s.scheduledOn}T00:00:00Z`))}</p>
      )}
    </main>
  )
}
