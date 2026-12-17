import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listAllMembers } from '@/lib/data/members'
import { listAssignments, listPool, listRoles } from '@/lib/data/ministry'
import { ASSIGNMENT_LABELS, nextSunday, shiftDays, ymd } from '@/lib/ministry/schema'
import { jakartaDate } from '@/lib/weeks/content'
import { assignAction, unassignAction } from './actions'

// Memuat nama jemaat: dirender per permintaan, tanpa cache bersama.
export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan mengatur jadwal.',
  isian: 'Perubahan tidak dapat diproses.',
  bukan_tim: 'Orang itu belum masuk tim peran ini.',
  sudah: 'Orang itu sudah bertugas di peran ini pada tanggal itu.',
  penuh: 'Peran ini sudah penuh pada tanggal itu.',
}
const TANGGAL = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const input = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-4'

export default async function JadwalPelayan({
  searchParams,
}: {
  searchParams: Promise<{ tanggal?: string; galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'schedule.manage', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Jadwal pelayan</h1>
        <p>Peran Anda belum diizinkan mengatur jadwal.</p>
      </main>
    )
  }

  const q = await searchParams
  const parsed = ymd.safeParse(q.tanggal)
  const date = parsed.success ? parsed.data : nextSunday(jakartaDate(new Date()))
  const [roles, pool, assignments, members] = await Promise.all([
    listRoles(branchId),
    listPool(branchId),
    listAssignments(branchId, date),
    listAllMembers(branchId),
  ])
  const name = new Map(members.map((m) => [m.id, m.fullName]))

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <Link className="underline" href="/admin/penatalayanan">
        Kembali ke peran & tim
      </Link>
      <h1 className="text-2xl font-semibold text-primary">Jadwal pelayan</h1>
      <p className="text-lg font-semibold">{TANGGAL.format(new Date(`${date}T00:00:00Z`))}</p>
      <nav aria-label="Pilih tanggal" className="flex flex-wrap items-center gap-3">
        <Link
          className="inline-flex min-h-12 items-center underline"
          href={`?tanggal=${shiftDays(date, -7)}`}
        >
          Pekan sebelumnya
        </Link>
        <Link
          className="inline-flex min-h-12 items-center underline"
          href={`?tanggal=${shiftDays(date, 7)}`}
        >
          Pekan berikutnya
        </Link>
        <form className="flex items-center gap-2">
          <input
            type="date"
            name="tanggal"
            defaultValue={date}
            className={input}
            aria-label="Tanggal"
          />
          <button type="submit" className="min-h-12 rounded-xl border border-primary px-4">
            Buka
          </button>
        </form>
      </nav>
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[q.galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      {roles.length === 0 && <p>Belum ada peran. Tambahkan dulu di halaman peran & tim.</p>}
      <ul className="flex flex-col gap-4">
        {roles.map((r) => {
          const mine = assignments.filter((a) => a.roleId === r.id)
          const taken = new Set(mine.map((a) => a.memberId))
          const options = (pool[r.id] ?? []).filter((id) => !taken.has(id))
          const full = mine.length >= r.headcount
          return (
            <li key={r.id} className="flex flex-col gap-3 rounded-2xl bg-card p-4">
              <h2 className="text-xl font-semibold">
                {r.name}{' '}
                <span className="text-base font-normal">
                  ({mine.length}/{r.headcount})
                </span>
              </h2>
              <ul className="flex flex-col gap-1">
                {mine.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {name.get(a.memberId) ?? 'Anggota (tidak aktif)'} ·{' '}
                      {ASSIGNMENT_LABELS[a.status]}
                    </span>
                    <form action={unassignAction}>
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="date" value={date} />
                      <button type="submit" className="min-h-12 px-3 underline">
                        Batalkan
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
              {!full &&
                (options.length === 0 ? (
                  <p>Tidak ada anggota tim yang tersedia. Isi tim di halaman peran & tim.</p>
                ) : (
                  <form action={assignAction} className="flex flex-wrap items-end gap-2">
                    <input type="hidden" name="roleId" value={r.id} />
                    <input type="hidden" name="date" value={date} />
                    <label className="flex min-w-48 flex-1 flex-col gap-1">
                      <span className="font-semibold">Tugaskan</span>
                      <select name="memberId" required className={input}>
                        <option value="">Pilih anggota tim…</option>
                        {options.map((id) => (
                          <option key={id} value={id}>
                            {name.get(id) ?? 'Anggota (tidak aktif)'}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="submit"
                      className="min-h-12 rounded-xl bg-primary px-6 text-on-primary"
                    >
                      Tugaskan
                    </button>
                  </form>
                ))}
            </li>
          )
        })}
      </ul>
    </main>
  )
}
