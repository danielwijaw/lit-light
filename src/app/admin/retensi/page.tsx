import { BTN_PRIMARY } from '@/components/ui'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { getRetention } from '@/lib/data/retention'
import { saveRetentionAction } from './actions'
import { AdminPage, NoAccess, Notice, Panel } from '@/components/admin/AdminPage'

export const instant = false
export const metadata = { title: 'Masa simpan data' }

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
    return <NoAccess title="Masa simpan data">Pengaturan ini hanya untuk Admin Gereja.</NoAccess>
  }
  const r = await getRetention(branchId)
  return (
    <AdminPage
      title="Masa simpan data"
      description="Data sensitif dihapus otomatis setiap pagi setelah masa simpannya lewat. Anda boleh mempersingkat; batas atasnya 12 bulan (365 hari). Perubahan berlaku untuk data yang masuk sesudahnya, dan tercantum di Kebijakan Privasi."
    >
      {ok && <Notice kind="ok">Tersimpan.</Notice>}
      {galat && (
        <Notice kind="error">
          {galat === 'izin'
            ? 'Anda tidak punya izin untuk ini.'
            : 'Isian belum valid. Cek angka dan batasnya.'}
        </Notice>
      )}
      <Panel>
        <form action={saveRetentionAction} className="form-grid">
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
          <div>
            <button type="submit" className={BTN_PRIMARY}>
              Simpan
            </button>
          </div>
        </form>
      </Panel>
    </AdminPage>
  )
}
