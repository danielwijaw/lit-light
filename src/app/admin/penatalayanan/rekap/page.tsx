import Link from 'next/link'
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
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Rekap konfirmasi</h1>
        <p>Peran Anda belum diizinkan mengatur penatalayanan.</p>
      </main>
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
        <button type="submit" className="min-h-12 rounded-xl bg-primary px-6 text-on-primary">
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
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-12">
      <Link className="underline" href="/admin/penatalayanan">
        Kembali ke peran & tim
      </Link>
      <h1 className="text-2xl font-semibold text-primary">Rekap konfirmasi</h1>
      <p>Jadwal {HORIZON_DAYS} hari ke depan yang masih perlu ditindaklanjuti.</p>
      {q.ok && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          {OK[q.ok] ?? 'Tersimpan.'}
        </p>
      )}
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[q.galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}

      <section aria-labelledby="tukar" className="flex flex-col gap-3">
        <h2 id="tukar" className="text-xl font-semibold">
          Permintaan tukar ({swapRows.length})
        </h2>
        {swapRows.length === 0 && <p>Tidak ada permintaan.</p>}
        {swapRows.map((a) => (
          <div key={a.id} className="flex flex-col gap-2 rounded-2xl bg-card p-4">
            {head(a)}
            {replaceForm(a, 'Setujui dengan pengganti')}
            <form action={rejectSwapAction}>
              <input
                type="hidden"
                name="swapId"
                value={swaps.find((s) => s.assignmentId === a.id)!.id}
              />
              <button type="submit" className="min-h-12 px-3 underline">
                Tolak permintaan
              </button>
            </form>
          </div>
        ))}
      </section>

      <section aria-labelledby="tolak" className="flex flex-col gap-3">
        <h2 id="tolak" className="text-xl font-semibold">
          Berhalangan, perlu pengganti ({declined.length})
        </h2>
        {declined.length === 0 && <p>Tidak ada.</p>}
        {declined.map((a) => (
          <div key={a.id} className="flex flex-col gap-2 rounded-2xl bg-card p-4">
            {head(a)}
            {replaceForm(a, 'Pengganti')}
          </div>
        ))}
      </section>

      <section aria-labelledby="belum" className="flex flex-col gap-3">
        <h2 id="belum" className="text-xl font-semibold">
          Belum konfirmasi ({pending.length})
        </h2>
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
      </section>
    </main>
  )
}
