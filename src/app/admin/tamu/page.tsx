import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { listGuests } from '@/lib/data/guests'
import {
  FOLLOW_UP_DAYS,
  GUEST_STATUSES,
  INTEREST_LABELS,
  isOverdue,
  STATUS_LABELS,
} from '@/lib/guests/schema'
import { setGuestStatusAction } from './actions'

// Memuat data pribadi tamu: dirender per permintaan, tanpa cache bersama.
export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan mengelola tamu.',
  isian: 'Perubahan tidak dapat diproses.',
}
const WAKTU = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'Asia/Jakarta',
  day: 'numeric',
  month: 'short',
})

export default async function AntreanTamu({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'guest.manage', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Tamu</h1>
        <p>Peran Anda belum diizinkan melihat kartu tamu.</p>
      </main>
    )
  }

  const { galat } = await searchParams
  const guests = (await listGuests(branchId)).filter((g) => g.status !== 'selesai')

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <h1 className="text-2xl font-semibold text-primary">Tamu yang perlu disapa</h1>
      {galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      {guests.length === 0 ? (
        <p>Belum ada tamu yang menunggu. Kartu tamu yang masuk akan muncul di sini.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {guests.map((g) => {
            const late = isOverdue(g)
            return (
              <li key={g.id} className="flex flex-col gap-2 rounded-2xl bg-card p-4">
                <p className="text-lg font-semibold">
                  {g.nickname}{' '}
                  <span className="text-sm font-normal">
                    · {STATUS_LABELS[g.status]} · masuk {WAKTU.format(new Date(g.createdAt))}
                  </span>
                </p>
                {late && (
                  <p role="note" className="font-semibold text-red-800">
                    Lebih dari {FOLLOW_UP_DAYS} hari belum dihubungi.
                  </p>
                )}
                {g.companions && <p>Datang dengan: {g.companions}</p>}
                {g.interests.length > 0 && (
                  <p>{g.interests.map((i) => INTEREST_LABELS[i]).join(' · ')}</p>
                )}
                {g.wa && (
                  <a
                    href={`https://wa.me/${g.wa}`}
                    rel="noopener noreferrer"
                    className="inline-flex min-h-12 items-center self-start rounded-xl border border-primary px-5"
                  >
                    Sapa lewat WhatsApp
                  </a>
                )}
                <form action={setGuestStatusAction} className="flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={g.id} />
                  {GUEST_STATUSES.filter((s) => s !== g.status).map((s) => (
                    <button
                      key={s}
                      type="submit"
                      name="status"
                      value={s}
                      className="min-h-12 rounded-xl border border-primary px-5"
                    >
                      Tandai: {STATUS_LABELS[s]}
                    </button>
                  ))}
                </form>
              </li>
            )
          })}
        </ul>
      )}
    </main>
  )
}
