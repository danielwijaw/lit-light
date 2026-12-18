import Link from 'next/link'
import { redirect } from 'next/navigation'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getChurchProfile } from '@/lib/data/church'
import { getGrants } from '@/lib/data/grants'
import { TEXT_SIZES, TEXT_SIZE_LABELS } from '@/lib/text-size'
import { THEMES, THEME_IDS } from '@/lib/theme/presets'
import { LogoField, LOGO_GALAT } from '@/components/LogoField'
import { saveChurchProfileAction } from './actions'

export const instant = false
export const metadata = { title: 'Profil gereja — Lit Light' }

const FIELDS = [
  ['name', 'Nama gereja', 'text', 120, true],
  ['tagline', 'Kalimat singkat di bawah nama', 'text', 200, false],
  ['city', 'Kota', 'text', 80, false],
  ['address', 'Alamat', 'text', 300, false],
  ['officeHours', 'Jam kantor', 'text', 200, false],
  ['officeWa', 'WhatsApp kantor', 'tel', 25, false],
  ['greeterName', 'Nama penyambut', 'text', 80, false],
] as const

export default async function ProfilPage({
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
  const church = await getChurchProfile()
  if (!church) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <p>Belum ada data gereja. Jalankan wizard awal atau isi data demo.</p>
      </main>
    )
  }
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold text-primary">Profil gereja</h1>
      <p>Tampil di beranda, footer, dan keluaran gereja.</p>
      {ok && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          Tersimpan.
        </p>
      )}
      {galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {galat === 'izin'
            ? 'Anda tidak punya izin untuk ini.'
            : (LOGO_GALAT[galat] ?? 'Isian belum valid. Cek nama dan nomor WhatsApp.')}
        </p>
      )}
      <form action={saveChurchProfileAction} className="flex flex-col gap-4">
        <LogoField mediaId={church.logoMediaId} />
        {FIELDS.map(([key, label, type, max, required]) => (
          <label key={key} className="flex flex-col gap-1">
            {label}
            <input
              name={key}
              type={type}
              maxLength={max}
              required={required}
              defaultValue={church[key]}
              className="min-h-12 rounded-xl border border-primary/40 bg-white px-4"
            />
          </label>
        ))}
        <label className="flex flex-col gap-1">
          Warna situs
          <select
            name="theme"
            defaultValue={church.theme}
            className="min-h-12 rounded-xl border border-primary/40 bg-white px-4"
          >
            {THEME_IDS.map((id) => (
              <option key={id} value={id}>
                {THEMES[id].label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Ukuran huruf bawaan untuk jemaat
          <select
            name="textScale"
            defaultValue={church.textScale}
            className="min-h-12 rounded-xl border border-primary/40 bg-white px-4"
          >
            {TEXT_SIZES.map((s) => (
              <option key={s} value={s}>
                {TEXT_SIZE_LABELS[s]}
              </option>
            ))}
          </select>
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
