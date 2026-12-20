import { ROW_BTN_DANGER } from '@/components/admin/FormParts'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { dayLabel, occurrences } from '@/lib/calendar/events'
import { getGrants } from '@/lib/data/grants'
import { listEvents } from '@/lib/data/events'
import { addDays, jakartaDate, jam } from '@/lib/weeks/content'
import { GALAT } from './messages'
import { deleteEventAction } from './actions'
import { AdminPage, Badge, EmptyState, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { DataTable } from '@/components/admin/DataTable'
import { BTN_PRIMARY } from '@/components/ui'
import { paginate } from '@/lib/pagination'

// Area pengurus dirender per permintaan (nonce CSP tidak cocok dengan shell statis).
export const instant = false

export default async function KelolaKalender({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; galat?: string; hal?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'schedule.manage', branchId)) {
    return <NoAccess title="Kalender">Peran Anda belum diizinkan mengelola kalender.</NoAccess>
  }

  const q = await searchParams
  const today = jakartaDate(new Date())
  const upcoming = occurrences(await listEvents(branchId), today, addDays(today, 365))
  // satu baris per acara (kejadian terdekat), bukan per kejadian
  const seen = new Set<string>()
  const rows = upcoming.filter(({ event }) => !seen.has(event.id) && seen.add(event.id))
  const churchWide = can(user, 'schedule.manage', null)
  const paged = paginate(rows, q.hal)

  return (
    <AdminPage
      title="Kalender"
      actions={
        <Link href="/admin/kalender/baru" className={BTN_PRIMARY}>
          Tambah acara
        </Link>
      }
    >
      <Flash
        ok={q.ok}
        galat={q.galat}
        okMap={{
          dihapus: 'Acara dihapus.',
          default: 'Acara ditambahkan. Kalender publik diperbarui.',
        }}
        galatMap={GALAT}
      />
      <Panel title="Acara mendatang" id="daftar" flush>
        <DataTable
          caption="Acara mendatang"
          rows={paged.rows}
          rowKey={({ event }) => event.id}
          empty={<EmptyState title="Belum ada acara mendatang" />}
          columns={[
            { key: 'acara', header: 'Acara', primary: true, cell: ({ event }) => event.title },
            {
              key: 'waktu',
              header: 'Terdekat',
              cell: ({ event, date }) => `${dayLabel(date)}, ${jam(event.startTime)}`,
            },
            {
              key: 'jenis',
              header: 'Jenis',
              cell: ({ event }) => (
                <span className="flex flex-wrap gap-1.5">
                  <Badge>{event.repeat === 'weekly' ? 'Setiap minggu' : 'Sekali'}</Badge>
                  {event.branchId === null && <Badge>Seluruh gereja</Badge>}
                </span>
              ),
            },
            {
              key: 'aksi',
              header: 'Aksi',
              align: 'right',
              cell: ({ event }) =>
                event.branchId !== null || churchWide ? (
                  <form action={deleteEventAction}>
                    <input type="hidden" name="id" value={event.id} />
                    <button type="submit" className={ROW_BTN_DANGER}>
                      Hapus acara
                    </button>
                  </form>
                ) : null,
            },
          ]}
        />
        <AdminPagination
          paged={paged}
          href={(n) => (n === 1 ? '/admin/kalender' : `/admin/kalender?hal=${n}`)}
          noun="acara"
        />
      </Panel>
    </AdminPage>
  )
}
