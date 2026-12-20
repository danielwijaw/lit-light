import { redirect } from 'next/navigation'
import { AdminPage, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { FormActions } from '@/components/admin/FormParts'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { SUGGESTED_ROLES } from '@/lib/ministry/schema'
import { createRoleAction } from '../actions'
import { GALAT } from '../messages'

export const instant = false

const input = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-4'

export default async function PeranBaru({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'schedule.manage', branchId)) {
    return (
      <NoAccess title="Peran baru">Peran Anda belum diizinkan mengatur penatalayanan.</NoAccess>
    )
  }
  const { galat } = await searchParams
  return (
    <AdminPage
      title="Peran baru"
      width="narrow"
      back={{ href: '/admin/penatalayanan', label: 'Penatalayanan' }}
    >
      <Flash galat={galat} galatMap={GALAT} />
      <Panel>
        <form action={createRoleAction} className="form-grid">
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Nama peran</span>
            <input name="name" required maxLength={60} list="saran" className={input} />
            <datalist id="saran">
              {SUGGESTED_ROLES.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Jumlah orang per ibadah</span>
            <input
              name="headcount"
              type="number"
              min={1}
              max={20}
              defaultValue={1}
              required
              className={input}
            />
          </label>
          <FormActions submit="Simpan peran" cancel="/admin/penatalayanan" />
        </form>
      </Panel>
    </AdminPage>
  )
}
