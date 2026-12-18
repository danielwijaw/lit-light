import Link from 'next/link'
import { redirect } from 'next/navigation'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { getWelcome } from '@/lib/data/welcome'
import { WELCOME_FIELDS } from '@/lib/guests/welcome'
import { saveWelcomeAction } from './actions'

export const instant = false
export const metadata = { title: 'Sambutan tamu — Lit Light' }

const GALAT: Record<string, string> = {
  izin: 'Anda tidak punya izin untuk ini.',
  isian:
    'Isian belum valid. Cek nomor WhatsApp penyambut, dan pastikan foto punya deskripsi (foto lama tetap tersimpan).',
  'foto-format':
    'Foto ditolak: pakai JPEG, PNG, atau WebP yang utuh (SVG tidak diterima). Isian lain sudah tersimpan.',
  'foto-ukuran': 'Foto ditolak: ukuran berkas maksimal 5 MB. Isian lain sudah tersimpan.',
  'foto-penyimpanan':
    'Penyimpanan berkas belum disiapkan, jadi foto belum bisa diunggah. Isian lain sudah tersimpan.',
}
const box = 'min-h-12 rounded-xl border border-primary/40 bg-white px-4'

export default async function SambutanPage({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; ok?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  const { galat, ok } = await searchParams
  if (!can({ grants }, 'user.manage', null)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <p>Pengaturan ini hanya untuk Admin Gereja.</p>
        <Link className="underline" href="/admin">
          Kembali ke dasbor
        </Link>
      </main>
    )
  }
  const w = await getWelcome()
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold text-primary">Sambutan tamu</h1>
      <p>
        Jawaban singkat dan foto di halaman{' '}
        <Link className="underline" href="/pertama-kali">
          Pertama kali datang
        </Link>
        . Kosongkan isian yang tidak perlu.
      </p>
      {ok && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          Tersimpan.
        </p>
      )}
      {galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      <form action={saveWelcomeAction} className="flex flex-col gap-4">
        <fieldset className="flex flex-col gap-3 rounded-2xl bg-card p-4">
          <legend className="px-1 font-semibold">Foto sambutan</legend>
          {w.photo && (
            // eslint-disable-next-line @next/next/no-img-element -- pratinjau kecil dari berkas sendiri
            <img
              src={`/media/${w.photo.mediaId}`}
              alt=""
              width={w.photo.width}
              height={w.photo.height}
              className="h-auto max-h-48 w-auto max-w-full self-start rounded-xl"
            />
          )}
          <label className="flex flex-col gap-1">
            {w.photo ? 'Ganti foto' : 'Pilih foto'}
            <input
              type="file"
              name="photoFile"
              accept="image/jpeg,image/png,image/webp"
              className={`${box} py-2`}
            />
            <span className="text-sm text-muted">
              JPEG, PNG, atau WebP, maksimal 5 MB; lokasi dan metadata dibuang. Foto tampil publik:
              pastikan orang di foto setuju, dan untuk anak minta izin orang tuanya.
            </span>
          </label>
          <label className="flex flex-col gap-1">
            Deskripsi foto (dibacakan untuk yang tidak melihat)
            <input
              name="photoAlt"
              maxLength={160}
              defaultValue={w.photo?.alt ?? ''}
              className={box}
            />
          </label>
          {w.photo && (
            <label className="flex min-h-12 items-center gap-3">
              <input type="checkbox" name="photoRemove" className="size-6" />
              Buang foto ini
            </label>
          )}
        </fieldset>
        {WELCOME_FIELDS.map(([key, label, max]) => (
          <label key={key} className="flex flex-col gap-1">
            {label}
            <textarea
              name={key}
              rows={2}
              maxLength={max}
              defaultValue={w[key]}
              className="rounded-xl border border-primary/40 bg-white px-4 py-3"
            />
          </label>
        ))}
        <label className="flex flex-col gap-1">
          WhatsApp penyambut
          <input
            name="waContact"
            type="tel"
            maxLength={25}
            defaultValue={w.waContact}
            placeholder="Mis. 0812…, kosongkan bila tidak ada"
            className={box}
          />
        </label>
        <button
          type="submit"
          className="min-h-12 rounded-xl bg-primary px-6 font-semibold text-white"
        >
          Simpan
        </button>
      </form>
      <Link className="underline" href="/admin">
        Kembali ke dasbor
      </Link>
    </main>
  )
}
