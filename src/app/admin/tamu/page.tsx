import { BTN_SECONDARY } from '@/components/ui'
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
import { AdminPage, Badge, EmptyState, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { paginate } from '@/lib/pagination'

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
  searchParams: Promise<{ galat?: string; hal?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'guest.manage', branchId)) {
    return <NoAccess title="Tamu">Peran Anda belum diizinkan melihat kartu tamu.</NoAccess>
  }

  const { galat, hal } = await searchParams
  const all = (await listGuests(branchId)).filter((g) => g.status !== 'selesai')
  const paged = paginate(all, hal)
  const guests = paged.rows

  return (
    <AdminPage title="Tamu yang perlu disapa" description="Kartu tamu yang belum selesai disapa.">
      <Flash galat={galat} galatMap={GALAT} />
      <Panel title="Menunggu disapa" id="daftar" flush>
        {guests.length === 0 ? (
          <EmptyState title="Belum ada tamu yang menunggu">
            Kartu tamu yang masuk akan muncul di sini.
          </EmptyState>
        ) : (
          <ul className="divide-y divide-line">
            {guests.map((g) => {
              const late = isOverdue(g)
              return (
                <li key={g.id} className="flex flex-col gap-2 px-5 py-4">
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-lg font-semibold">
                    {g.nickname}
                    <Badge tone={late ? 'danger' : 'warn'}>{STATUS_LABELS[g.status]}</Badge>
                    <span className="text-sm font-normal text-muted">
                      masuk {WAKTU.format(new Date(g.createdAt))}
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
                      className={`${BTN_SECONDARY} self-start`}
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
                        className={BTN_SECONDARY}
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
        <AdminPagination
          paged={paged}
          href={(n) => (n === 1 ? '/admin/tamu' : `/admin/tamu?hal=${n}`)}
          noun="tamu"
        />
      </Panel>
    </AdminPage>
  )
}
