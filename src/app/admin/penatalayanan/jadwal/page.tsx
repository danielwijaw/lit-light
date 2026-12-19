import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { blockedOn } from '@/lib/data/devices'
import { listAllMembers } from '@/lib/data/members'
import { listAssignments, listAssignmentsRange, listPool, listRoles } from '@/lib/data/ministry'
import { householdClashes, householdMatesOnDay, monthBounds } from '@/lib/ministry/household'
import { ASSIGNMENT_LABELS, nextSunday, shiftDays, ymd } from '@/lib/ministry/schema'
import { jakartaDate } from '@/lib/weeks/content'
import { assignAction, generateAction, unassignAction } from './actions'

// Memuat nama jemaat: dirender per permintaan, tanpa cache bersama.
export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan mengatur jadwal.',
  isian: 'Perubahan tidak dapat diproses.',
  bukan_tim: 'Orang itu belum masuk tim peran ini.',
  sudah: 'Orang itu sudah bertugas di peran ini pada tanggal itu.',
  penuh: 'Peran ini sudah penuh pada tanggal itu.',
  lewat: 'Semua Minggu pada bulan itu sudah lewat.',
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
  searchParams: Promise<{
    tanggal?: string
    galat?: string
    ok?: string
    isi?: string
    kurang?: string
  }>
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
  const bounds = monthBounds(date.slice(0, 7))
  const [roles, pool, assignments, members, monthAssignments] = await Promise.all([
    listRoles(branchId),
    listPool(branchId),
    listAssignments(branchId, date),
    listAllMembers(branchId),
    listAssignmentsRange(branchId, bounds.from, bounds.to),
  ])
  const name = new Map(members.map((m) => [m.id, m.fullName]))
  // Peringatan satu rumah tangga (D-72): hanya tanda, jadwal tidak ditolak dan tidak diubah.
  const householdOf = new Map(
    members.flatMap((m) => (m.household ? [[m.id, m.household.id] as const] : [])),
  )
  const clashes = householdClashes(monthAssignments, householdOf)
  const clashToday = new Set(
    clashes.filter((c) => c.serviceDate === date).flatMap((c) => c.memberIds),
  )
  const names = (ids: string[]) =>
    ids.map((id) => name.get(id) ?? 'Anggota (tidak aktif)').join(', ')
  const off = await blockedOn(
    [...new Set([...Object.values(pool).flat(), ...assignments.map((a) => a.memberId)])],
    date,
  )
  const count = (v?: string) => (/^\d{1,3}$/.test(v ?? '') ? Number(v) : 0)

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
      {q.ok === 'susun' && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          Jadwal disusun: {count(q.isi)} penugasan ditambahkan
          {count(q.kurang) > 0 &&
            `, ${count(q.kurang)} slot belum terisi (tim kurang, berhalangan, atau batas bulanan)`}
          . Periksa dan ubah bila perlu.
        </p>
      )}
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[q.galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      {clashes.length > 0 && (
        <section
          aria-labelledby="serumah"
          role="note"
          className="flex flex-col gap-2 rounded-2xl border border-accent bg-accent/20 p-4"
        >
          <h2 id="serumah" className="text-xl font-semibold">
            Perhatian: satu rumah tangga bertugas bersamaan
          </h2>
          <p>
            Ini hanya peringatan; jadwal tidak diubah. Ubah bila keluarga itu sebaiknya tidak
            bertugas di hari yang sama.
          </p>
          <ul className="flex flex-col gap-1">
            {clashes.map((c) => (
              <li key={`${c.serviceDate}-${c.householdId}`}>
                <Link className="underline" href={`?tanggal=${c.serviceDate}`}>
                  {TANGGAL.format(new Date(`${c.serviceDate}T00:00:00Z`))}
                </Link>
                : {names(c.memberIds)}
              </li>
            ))}
          </ul>
        </section>
      )}
      {roles.length > 0 && (
        <section
          aria-labelledby="susun"
          className="flex flex-col gap-3 rounded-2xl border border-primary/30 p-4"
        >
          <h2 id="susun" className="text-xl font-semibold">
            Susun otomatis sebulan
          </h2>
          <p>
            Mengisi slot kosong pada setiap Minggu secara bergiliran, menghormati tanggal
            berhalangan, satu orang satu peran per hari. Jadwal yang sudah ada tidak diubah.
          </p>
          <form action={generateAction} className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1">
              <span className="font-semibold">Bulan</span>
              <input
                type="month"
                name="month"
                required
                defaultValue={date.slice(0, 7)}
                className={input}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold">Maksimal per orang</span>
              <input
                type="number"
                name="max"
                min={1}
                max={8}
                defaultValue={2}
                required
                className={input}
              />
            </label>
            <button type="submit" className="min-h-12 rounded-xl bg-primary px-6 text-on-primary">
              Susun
            </button>
          </form>
        </section>
      )}
      {roles.length === 0 && <p>Belum ada peran. Tambahkan dulu di halaman peran & tim.</p>}
      <ul className="flex flex-col gap-4">
        {roles.map((r) => {
          const mine = assignments.filter((a) => a.roleId === r.id)
          const taken = new Set(mine.map((a) => a.memberId))
          const options = (pool[r.id] ?? []).filter((id) => !taken.has(id))
          const filled = mine.filter((a) => a.status !== 'swapped').length
          const full = filled >= r.headcount
          return (
            <li key={r.id} className="flex flex-col gap-3 rounded-2xl bg-card p-4">
              <h2 className="text-xl font-semibold">
                {r.name}{' '}
                <span className="text-base font-normal">
                  ({filled}/{r.headcount})
                </span>
              </h2>
              <ul className="flex flex-col gap-1">
                {mine.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {name.get(a.memberId) ?? 'Anggota (tidak aktif)'} ·{' '}
                      {ASSIGNMENT_LABELS[a.status]}
                      {off.has(a.memberId) && ' · menandai berhalangan di tanggal ini'}
                      {clashToday.has(a.memberId) &&
                        ` · Perhatian: serumah dengan ${names(householdMatesOnDay(a.memberId, assignments, householdOf))} yang juga bertugas hari ini`}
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
                            {off.has(id) ? ' (berhalangan)' : ''}
                            {householdMatesOnDay(id, assignments, householdOf).length > 0
                              ? ` (serumah dengan ${names(householdMatesOnDay(id, assignments, householdOf))} yang sudah bertugas)`
                              : ''}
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
