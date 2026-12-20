import { ROW_BTN_DANGER } from '@/components/admin/FormParts'
import { BTN_PRIMARY } from '@/components/ui'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { blockedInRange } from '@/lib/data/devices'
import { getGrants } from '@/lib/data/grants'
import { listAllMembers } from '@/lib/data/members'
import { listAssignmentsRange, listOpenSwaps, listPool, listRoles } from '@/lib/data/ministry'
import { ASSIGNMENT_LABELS, shiftDays } from '@/lib/ministry/schema'
import { jakartaDate } from '@/lib/weeks/content'
import { rejectSwapAction, replaceAction } from './actions'
import { AdminPage, NoAccess, Notice, Panel } from '@/components/admin/AdminPage'

// Memuat nama jemaat: dirender per permintaan, tanpa cache bersama.
export const instant = false

const HORIZON_DAYS = 28
const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan mengatur penatalayanan.',
  isian: 'Perubahan tidak dapat diproses.',
  bukan_tim: 'Pengganti harus anggota tim peran ini.',
  sudah: 'Orang itu sudah tercatat di peran ini pada tanggal itu.',
}
const OK: Record<string, string> = {
  diganti: 'Petugas diganti. Pengganti akan melihat jadwalnya di HP-nya.',
  ditolak: 'Permintaan tukar ditolak.',
}
const TANGGAL = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const input = 'min-h-12 rounded-xl border border-primary/40 bg-card px-4'

export default async function Rekap({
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
      <NoAccess title="Rekap konfirmasi">
        Peran Anda belum diizinkan mengatur penatalayanan.
      </NoAccess>
    )
  }

  const q = await searchParams
  const today = jakartaDate(new Date())
  const to = shiftDays(today, HORIZON_DAYS)
  const [roles, pool, members, upcoming, swaps] = await Promise.all([
    listRoles(branchId),
    listPool(branchId),
    listAllMembers(branchId),
    listAssignmentsRange(branchId, today, to),
    listOpenSwaps(branchId),
  ])
  const live = upcoming.filter((a) => a.status !== 'swapped')
  const blocked = await blockedInRange([...new Set(Object.values(pool).flat())], today, to)
  const name = new Map(members.map((m) => [m.id, m.fullName]))
  const role = new Map(roles.map((r) => [r.id, r]))
  const requested = new Set(swaps.map((s) => s.assignmentId))
  const swapRows = live.filter((a) => requested.has(a.id))
  const declined = live.filter((a) => a.status === 'declined' && !requested.has(a.id))
  const pending = live.filter((a) => a.status === 'pending' && !requested.has(a.id))

  const replaceForm = (a: (typeof live)[number], label: string) => {
    const taken = new Set(
      live
        .filter((x) => x.roleId === a.roleId && x.serviceDate === a.serviceDate)
        .map((x) => x.memberId),
    )
    const options = (pool[a.roleId] ?? []).filter((id) => !taken.has(id))
    return options.length === 0 ? (
      <p>Tidak ada anggota tim yang tersedia untuk menggantikan.</p>
    ) : (
      <form action={replaceAction} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="assignmentId" value={a.id} />
        <label className="flex min-w-48 flex-1 flex-col gap-1">
          <span className="font-semibold">{label}</span>
          <select name="memberId" required className={input}>
            <option value="">Pilih pengganti…</option>
            {options.map((id) => (
              <option key={id} value={id}>
                {name.get(id) ?? 'Anggota (tidak aktif)'}
                {(blocked[a.serviceDate] ?? []).includes(id) ? ' (berhalangan)' : ''}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className={BTN_PRIMARY}>
          Ganti
        </button>
      </form>
    )
  }
  const head = (a: (typeof live)[number]) => (
    <p className="font-semibold">
      {TANGGAL.format(new Date(`${a.serviceDate}T00:00:00Z`))} · {role.get(a.roleId)?.name ?? ''} ·{' '}
      {name.get(a.memberId) ?? 'Anggota (tidak aktif)'}
    </p>
  )

  return (
    <AdminPage
      title="Rekap konfirmasi"

      back={{ href: '/admin/penatalayanan', label: 'Penatalayanan' }}
    >
      <p>Jadwal {HORIZON_DAYS} hari ke depan yang masih perlu ditindaklanjuti.</p>
      {q.ok && <Notice kind="ok">{OK[q.ok] ?? 'Tersimpan.'}</Notice>}
      {q.galat && <Notice kind="error">{GALAT[q.galat] ?? 'Terjadi kesalahan.'}</Notice>}

      <Panel id="tukar" title={`Permintaan tukar (${swapRows.length})`}>
        {swapRows.length === 0 && <p>Tidak ada permintaan.</p>}
        {swapRows.map((a) => (
          <div
            key={a.id}
            className="flex flex-col gap-2 rounded-2xl border border-line bg-surface shadow-sm p-4"
          >
            {head(a)}
            {replaceForm(a, 'Setujui dengan pengganti')}
            <form action={rejectSwapAction}>
              <input
                type="hidden"
                name="swapId"
                value={swaps.find((s) => s.assignmentId === a.id)!.id}
              />
              <button type="submit" className={ROW_BTN_DANGER}>
                Tolak permintaan
              </button>
            </form>
          </div>
        ))}
      </Panel>

      <Panel id="tolak" title={`Berhalangan, perlu pengganti (${declined.length})`}>
        {declined.length === 0 && <p>Tidak ada.</p>}
        {declined.map((a) => (
          <div
            key={a.id}
            className="flex flex-col gap-2 rounded-2xl border border-line bg-surface shadow-sm p-4"
          >
            {head(a)}
            {replaceForm(a, 'Pengganti')}
          </div>
        ))}
      </Panel>

      <Panel id="belum" title={`Belum konfirmasi (${pending.length})`}>
        {pending.length === 0 && <p>Semua sudah menjawab.</p>}
        <ul className="flex flex-col gap-1">
          {pending.map((a) => (
            <li key={a.id}>
              {TANGGAL.format(new Date(`${a.serviceDate}T00:00:00Z`))} ·{' '}
              {role.get(a.roleId)?.name ?? ''} · {name.get(a.memberId) ?? 'Anggota (tidak aktif)'} ·{' '}
              {ASSIGNMENT_LABELS[a.status]}
            </li>
          ))}
        </ul>
      </Panel>
    </AdminPage>
  )
}
