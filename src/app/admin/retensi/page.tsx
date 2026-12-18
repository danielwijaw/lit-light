import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { getRetention } from '@/lib/data/retention'
import { saveRetentionAction } from './actions'

export const instant = false
export const metadata = { title: 'Masa simpan data — Lit Light' }

const FIELDS = [
  ['guestMonths', 'Kartu tamu', 'bulan', 12],
  ['prayerClosedDays', 'Permohonan doa, setelah ditutup', 'hari', 365],
  ['prayerOpenMonths', 'Permohonan doa, paling lama', 'bulan', 12],
  ['requestClosedDays', 'Pengajuan layanan, setelah selesai', 'hari', 365],
  ['requestOpenMonths', 'Pengajuan layanan, paling lama', 'bulan', 12],
] as const

export default async function RetensiPage({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; ok?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  const branchId = await managedBranchId(grants)
  const { galat, ok } = await searchParams
  if (!branchId || !can({ grants }, 'user.manage', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <p>Pengaturan ini hanya untuk Admin Gereja.</p>
        <Link className="underline" href="/admin">
          Kembali ke dasbor
        </Link>
      </main>
    )
  }
  const r = await getRetention(branchId)
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-16">
      <h1 className="text-2xl font-semibold text-primary">Masa simpan data</h1>
      <p>
        Data sensitif dihapus otomatis setiap pagi setelah masa simpannya lewat. Anda boleh
        mempersingkat; batas atasnya 12 bulan (365 hari). Perubahan berlaku untuk data yang masuk
        sesudahnya, dan tercantum di Kebijakan Privasi.
      </p>
      {ok && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          Tersimpan.
        </p>
      )}
      {galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {galat === 'izin'
            ? 'Anda tidak punya izin untuk ini.'
            : 'Isian belum valid. Cek angka dan batasnya.'}
        </p>
      )}
      <form action={saveRetentionAction} className="flex flex-col gap-4">
        {FIELDS.map(([key, label, unit, max]) => (
          <label key={key} className="flex flex-col gap-1">
            {label} ({unit}, 1–{max})
            <input
              name={key}
              type="number"
              inputMode="numeric"
              min={1}
              max={max}
              required
              defaultValue={r[key]}
              className="min-h-12 rounded-xl border border-primary/40 bg-white px-4"
            />
          </label>
        ))}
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
