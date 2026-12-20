import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isExpired, isUpcoming, KIND_LABELS, STATUS_LABELS } from '@/lib/announcements/schema'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listAnnouncements } from '@/lib/data/announcements'
import { getGrants } from '@/lib/data/grants'
import { jakartaDate } from '@/lib/weeks/content'
import {
  AdminPage,
  Badge,
  EmptyState,
  Flash,
  NoAccess,
  Notice,
  Panel,
} from '@/components/admin/AdminPage'
import { RowLink } from '@/components/admin/FormParts'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { DataTable } from '@/components/admin/DataTable'
import { BTN_PRIMARY } from '@/components/ui'
import { GALAT } from './messages'
import { paginate } from '@/lib/pagination'

// Area pengurus dirender per permintaan (nonce CSP tidak cocok dengan shell statis).
export const instant = false

const OK: Record<string, string> = {
  dibuat: 'Pengumuman disimpan.',
  diubah: 'Perubahan tersimpan.',
  dihapus: 'Pengumuman dihapus.',
}
const PUSH: Record<string, string> = {
  sent: 'Notifikasi terkirim.',
  quiet: 'Notifikasi tidak dikirim: sedang jam tenang (21.00–05.00).',
  duplicate: 'Notifikasi untuk pengumuman ini sudah pernah dikirim.',
  disabled: 'Notifikasi belum diaktifkan di server.',
  empty: 'Belum ada yang berlangganan.',
  belum: 'Notifikasi tidak dikirim: hanya untuk pengumuman umum yang terbit dan sedang tampil.',
  kosong: 'Belum ada yang berlangganan.',
}
const todayWib = () => jakartaDate(new Date())

export default async function KelolaPengumuman({
  searchParams,
}: {
  searchParams: Promise<{ hal?: string; ok?: string; galat?: string; push?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'announcement.write', branchId)) {
    return <NoAccess title="Pengumuman">Peran Anda belum diizinkan mengelola pengumuman.</NoAccess>
  }

  const q = await searchParams
  const today = todayWib()
  const items = await listAnnouncements(branchId)

  const paged = paginate(items, q.hal)
  const statusOf = (a: (typeof items)[number]) =>
    isUpcoming(a, today)
      ? { tone: 'warn' as const, text: 'Terjadwal' }
      : isExpired(a, today)
        ? { tone: 'neutral' as const, text: 'Sudah berakhir' }
        : { tone: 'ok' as const, text: STATUS_LABELS[a.status] }
  return (
    <AdminPage
      title="Pengumuman & kabar jemaat"
      description="Yang terbit tampil di beranda dan halaman Pengumuman."
      actions={
        <Link href="/admin/pengumuman/baru" className={BTN_PRIMARY}>
          Pengumuman baru
        </Link>
      }
    >
      <Flash ok={q.ok} galat={q.galat} okMap={OK} galatMap={GALAT} />
      {q.push && PUSH[q.push] && <Notice>{PUSH[q.push]}</Notice>}
      <Panel title="Semua pengumuman" id="daftar" flush>
        <DataTable
          caption="Daftar pengumuman"
          rows={paged.rows}
          rowKey={(a) => a.id}
          empty={<EmptyState title="Belum ada pengumuman" />}
          columns={[
            {
              key: 'judul',
              header: 'Judul',
              primary: true,
              cell: (a) => (
                <>
                  {a.title}
                  {a.branchId === null && (
                    <span className="ml-2 text-px13 text-muted">seluruh gereja</span>
                  )}
                </>
              ),
            },
            { key: 'jenis', header: 'Jenis', width: 'w-36', cell: (a) => KIND_LABELS[a.kind] },
            {
              key: 'tayang',
              header: 'Tayang',
              width: 'w-56',
              cell: (a) => `${a.startsOn} s.d. ${a.endsOn}`,
            },
            {
              key: 'status',
              header: 'Status',
              width: 'w-36',
              cell: (a) => <Badge tone={statusOf(a).tone}>{statusOf(a).text}</Badge>,
            },
            {
              key: 'aksi',
              header: 'Aksi',
              align: 'right',
              width: 'w-28',
              cell: (a) => <RowLink href={`/admin/pengumuman/${a.id}`}>Sunting</RowLink>,
            },
          ]}
        />
        <AdminPagination
          paged={paged}
          href={(p) => (p === 1 ? '/admin/pengumuman' : `/admin/pengumuman?hal=${p}`)}
          noun="pengumuman"
        />
      </Panel>
    </AdminPage>
  )
}
