import { notFound, redirect } from 'next/navigation'
import { AdminPage, EmptyState, NoAccess, Notice, Panel } from '@/components/admin/AdminPage'
import { DataTable } from '@/components/admin/DataTable'
import { ROW_BTN_DANGER } from '@/components/admin/FormParts'
import { BTN_PRIMARY } from '@/components/ui'
import { can, ROLES, ROLE_LABELS } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listBranches } from '@/lib/data/branches'
import { getGrants, listStaff } from '@/lib/data/grants'
import { grantRoleAction, revokeRoleAction } from '../actions'
import { branchLabel, GALAT, OK } from '../messages'

export const instant = false
export const metadata = { title: 'Atur peran' }

export default async function AturPeran({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>
  searchParams: Promise<{ galat?: string; ok?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  if (!can({ grants }, 'user.manage', null)) {
    return <NoAccess title="Peran pengurus">Pengaturan ini hanya untuk Admin Gereja.</NoAccess>
  }
  const { userId } = await params
  const { galat, ok } = await searchParams
  const [staff, branches] = await Promise.all([listStaff(), listBranches()])
  const m = staff.find((s) => s.userId === userId)
  if (!m) notFound()

  return (
    <AdminPage
      title={`Peran: ${m.name}${m.userId === session.user.id ? ' (Anda)' : ''}`}
      description={`${m.username ?? m.email}${m.disabled ? ' · Nonaktif' : ''}`}
      back={{ href: '/admin/peran', label: 'Peran pengurus' }}
    >
      {ok && OK[ok] && <Notice kind="ok">{OK[ok]}</Notice>}
      {galat && <Notice kind="error">{GALAT[galat] ?? GALAT.isian}</Notice>}
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Panel title="Peran saat ini" flush>
          <DataTable
            caption={`Peran ${m.name}`}
            rows={m.grants}
            rowKey={(g) => `${g.role}:${g.branchId}`}
            empty={<EmptyState title="Belum memegang peran" />}
            columns={[
              { key: 'role', header: 'Peran', primary: true, cell: (g) => ROLE_LABELS[g.role] },
              { key: 'branch', header: 'Cabang', cell: (g) => branchLabel(branches, g.branchId) },
              {
                key: 'act',
                header: '',
                align: 'right',
                cell: (g) => (
                  <form action={revokeRoleAction}>
                    <input type="hidden" name="userId" value={m.userId} />
                    <input type="hidden" name="role" value={g.role} />
                    <input type="hidden" name="branchId" value={g.branchId ?? ''} />
                    <button
                      type="submit"
                      aria-label={`Cabut ${ROLE_LABELS[g.role]} dari ${m.name}`}
                      className={ROW_BTN_DANGER}
                    >
                      Cabut
                    </button>
                  </form>
                ),
              },
            ]}
          />
        </Panel>
        <Panel title="Beri peran">
          <form action={grantRoleAction} className="form-grid">
            <input type="hidden" name="userId" value={m.userId} />
            <label className="flex flex-col gap-1">
              Peran
              <select name="role" defaultValue="secretary">
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              Cabang
              <select name="branchId" defaultValue={branches[0]?.id ?? ''}>
                <option value="">Semua cabang (Admin Gereja)</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <div>
              <button
                type="submit"
                aria-label={`Beri peran kepada ${m.name}`}
                className={BTN_PRIMARY}
              >
                Beri peran
              </button>
            </div>
          </form>
        </Panel>
      </div>
    </AdminPage>
  )
}
