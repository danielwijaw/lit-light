import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listAllMembers } from '@/lib/data/members'
import { listPool, listRoles } from '@/lib/data/ministry'
import { AdminPage, Badge, EmptyState, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { DANGER_BTN, ROW_BTN_DANGER } from '@/components/admin/FormParts'
import { BTN_PRIMARY, BTN_SECONDARY } from '@/components/ui'
import { SUGGESTED_ROLES } from '@/lib/ministry/schema'
import { addToPoolAction, deleteRoleAction, removeFromPoolAction } from './actions'
import { GALAT } from './messages'

// Memuat nama jemaat: dirender per permintaan, tanpa cache bersama.
export const instant = false

const OK: Record<string, string> = {
  peran: 'Peran ditambahkan.',
  peran_dihapus: 'Peran dihapus beserta tim dan jadwalnya.',
  tim: 'Tim diperbarui.',
}

export default async function Penatalayanan({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'schedule.manage', branchId)) {
    return (
      <NoAccess title="Penatalayanan">Peran Anda belum diizinkan mengatur penatalayanan.</NoAccess>
    )
  }

  const q = await searchParams
  const [roles, pool, members] = await Promise.all([
    listRoles(branchId),
    listPool(branchId),
    listAllMembers(branchId),
  ])
  const name = new Map(members.map((m) => [m.id, m.fullName]))

  return (
    <AdminPage
      title="Penatalayanan"
      description="Peran pelayanan, tim, dan jadwal per ibadah."

      actions={
        <>
          <Link className={BTN_SECONDARY} href="/admin/penatalayanan/jadwal">
            Jadwal pelayan
          </Link>
          <Link className={BTN_SECONDARY} href="/admin/penatalayanan/rekap">
            Rekap konfirmasi
          </Link>
          <Link className={BTN_PRIMARY} href="/admin/penatalayanan/baru">
            Peran baru
          </Link>
        </>
      }
    >
      <Flash ok={q.ok} galat={q.galat} okMap={OK} galatMap={GALAT} />
      {roles.length === 0 && (
        <EmptyState title="Belum ada peran">Contoh: {SUGGESTED_ROLES.join(', ')}.</EmptyState>
      )}
      <ul className="grid items-start gap-6 lg:grid-cols-2 2xl:grid-cols-3">
        {roles.map((r) => {
          const team = pool[r.id] ?? []
          const candidates = members.filter((m) => !team.includes(m.id))
          return (
            <li key={r.id}>
              <Panel title={r.name} actions={<Badge>{r.headcount} orang per ibadah</Badge>}>
                {team.length === 0 ? (
                  <p>Tim belum diisi.</p>
                ) : (
                  <ul className="flex flex-col divide-y divide-line">
                    {team.map((id) => (
                      <li
                        key={id}
                        className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                      >
                        <span>{name.get(id) ?? 'Anggota (tidak aktif)'}</span>
                        <form action={removeFromPoolAction}>
                          <input type="hidden" name="roleId" value={r.id} />
                          <input type="hidden" name="memberId" value={id} />
                          <button type="submit" className={ROW_BTN_DANGER}>
                            Keluarkan
                          </button>
                        </form>
                      </li>
                    ))}
                  </ul>
                )}
                <form action={addToPoolAction} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="roleId" value={r.id} />
                  <label className="flex min-w-48 flex-1 flex-col gap-1">
                    <span className="font-semibold">Tambah ke tim</span>
                    <select name="memberId" required>
                      <option value="">Pilih anggota…</option>
                      {candidates.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.fullName}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button type="submit" className={BTN_PRIMARY}>
                    Tambah
                  </button>
                </form>
                <form action={deleteRoleAction} className="border-t border-line pt-4">
                  <input type="hidden" name="roleId" value={r.id} />
                  <button type="submit" className={DANGER_BTN}>
                    Hapus peran ini
                  </button>
                </form>
              </Panel>
            </li>
          )
        })}
      </ul>
    </AdminPage>
  )
}
