import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { dayLabel, occurrences } from '@/lib/calendar/events'
import { getGrants } from '@/lib/data/grants'
import { listEvents } from '@/lib/data/events'
import { addDays, jakartaDate, jam } from '@/lib/weeks/content'
import { createEventAction, deleteEventAction } from './actions'

// Area pengurus dirender per permintaan (nonce CSP tidak cocok dengan shell statis).
export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan mengelola acara ini.',
  isian: 'Isian belum tepat. Periksa tanggal, jam (HH:MM), dan batas ulang.',
}
const input = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-4'

export default async function KelolaKalender({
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
        <h1 className="text-2xl font-semibold text-primary">Kalender</h1>
        <p>Peran Anda belum diizinkan mengelola kalender.</p>
      </main>
    )
  }

  const q = await searchParams
  const today = jakartaDate(new Date())
  const upcoming = occurrences(await listEvents(branchId), today, addDays(today, 365))
  // satu baris per acara (kejadian terdekat), bukan per kejadian
  const seen = new Set<string>()
  const rows = upcoming.filter(({ event }) => !seen.has(event.id) && seen.add(event.id))
  const churchWide = can(user, 'schedule.manage', null)

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-8 px-6 py-12">
      <h1 className="text-2xl font-semibold text-primary">Kalender</h1>
      {q.ok && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          {q.ok === 'dihapus' ? 'Acara dihapus.' : 'Acara ditambahkan. Kalender publik diperbarui.'}
        </p>
      )}
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[q.galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {rows.length === 0 && <li>Belum ada acara mendatang.</li>}
        {rows.map(({ event, date }) => (
          <li key={event.id} className="flex flex-col gap-1 rounded-2xl bg-card p-4">
            <p className="text-lg font-semibold">{event.title}</p>
            <p>
              {dayLabel(date)}, {jam(event.startTime)}
              {event.repeat === 'weekly' ? ' · setiap minggu' : ''}
              {event.branchId === null ? ' · seluruh gereja' : ''}
            </p>
            {(event.branchId !== null || churchWide) && (
              <form action={deleteEventAction}>
                <input type="hidden" name="id" value={event.id} />
                <button type="submit" className="min-h-12 rounded-xl border border-primary px-5">
                  Hapus acara
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>

      <form
        action={createEventAction}
        className="flex flex-col gap-4 rounded-2xl border border-primary/30 p-4"
      >
        <h2 className="text-xl font-semibold">Tambah acara</h2>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Nama acara</span>
          <input name="title" required maxLength={100} className={input} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Tanggal</span>
          <input name="startsOn" type="date" required className={input} />
        </label>
        <div className="flex gap-3">
          <label className="flex flex-1 flex-col gap-1">
            <span className="font-semibold">Jam mulai</span>
            <input name="startTime" type="time" required className={input} />
          </label>
          <label className="flex flex-1 flex-col gap-1">
            <span className="font-semibold">Jam selesai (opsional)</span>
            <input name="endTime" type="time" className={input} />
          </label>
        </div>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Tempat</span>
          <input name="location" maxLength={120} className={input} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Keterangan</span>
          <textarea name="description" rows={3} maxLength={500} className={input} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Pengulangan</span>
          <select name="repeat" defaultValue="none" className={input}>
            <option value="none">Sekali saja</option>
            <option value="weekly">Setiap minggu</option>
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Berulang sampai (opsional, hanya mingguan)</span>
          <input name="repeatUntil" type="date" className={input} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Berlaku untuk</span>
          <select name="scope" defaultValue="branch" className={input}>
            <option value="branch">Cabang saya</option>
            {churchWide && <option value="church">Seluruh gereja</option>}
          </select>
        </label>
        <button
          type="submit"
          className="min-h-12 self-start rounded-xl bg-primary px-6 text-on-primary"
        >
          Simpan acara
        </button>
      </form>
    </main>
  )
}
