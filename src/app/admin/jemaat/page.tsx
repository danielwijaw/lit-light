import Link from 'next/link'
import { redirect } from 'next/navigation'
import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { pageMembers } from '@/lib/data/members'
import { BRANCH_STATUS_LABELS } from '@/lib/members/schema'
import { MemberSearch } from './MemberSearch'
import { AdminPage, Badge, EmptyState, Flash, NoAccess, Panel } from '@/components/admin/AdminPage'
import { AdminPagination } from '@/components/admin/AdminPagination'
import { DataTable } from '@/components/admin/DataTable'
import { BTN_PRIMARY, BTN_SECONDARY } from '@/components/ui'
import { DEFAULT_PER_PAGE, paginate } from '@/lib/pagination'

// Memuat data pribadi jemaat: dirender per permintaan, tanpa cache bersama.
export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan melakukan itu.',
  isian: 'Data tidak dapat diproses.',
}
const OK: Record<string, string> = {
  dihapus: 'Data jemaat dihapus permanen.',
  dipindah: 'Jemaat dipindahkan ke cabang tujuan.',
}

export default async function DaftarJemaat({
  searchParams,
}: {
  searchParams: Promise<{ galat?: string; ok?: string; hal?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')

  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'member.read', branchId)) {
    return <NoAccess title="Jemaat">Peran Anda belum diizinkan melihat data jemaat.</NoAccess>
  }

  const q = await searchParams
  const n = Number.parseInt(q.hal ?? '', 10)
  const wanted = Number.isFinite(n) && n > 0 ? n : 1
  const first = await pageMembers(branchId, wanted, DEFAULT_PER_PAGE)
  // Nomor di luar jangkauan dijepit ke halaman terakhir.
  const last = Math.max(1, Math.ceil(first.count / DEFAULT_PER_PAGE))
  const { items, count } =
    wanted > last ? await pageMembers(branchId, last, DEFAULT_PER_PAGE) : first
  const paged = paginate(Array.from({ length: count }), String(Math.min(wanted, last)))
  const href = (p: number) => (p === 1 ? '/admin/jemaat' : `/admin/jemaat?hal=${p}`)

  return (
    <AdminPage
      title="Jemaat"
      description="Daftar jemaat di cabang yang sedang dikelola."
      actions={
        <>
          <Link className={BTN_SECONDARY} href="/admin/jemaat/laporan">
            Laporan
          </Link>
          <Link className={BTN_SECONDARY} href="/admin/jemaat/arsip">
            Arsip
          </Link>
          {can(user, 'member.export', branchId) && (
            // berkas unduhan (bukan halaman), jadi memakai <a> biasa
            // eslint-disable-next-line @next/next/no-html-link-for-pages
            <a className={BTN_SECONDARY} href="/admin/jemaat/ekspor">
              Ekspor CSV
            </a>
          )}
          {can(user, 'member.write', branchId) && (
            <>
              <Link className={BTN_SECONDARY} href="/admin/jemaat/impor">
                Impor CSV
              </Link>
              <Link className={BTN_PRIMARY} href="/admin/jemaat/baru">
                Tambah jemaat
              </Link>
            </>
          )}
        </>
      }
    >
      <Flash ok={q.ok} galat={q.galat} okMap={OK} galatMap={GALAT} />
      <MemberSearch />
      <Panel title="Semua jemaat" id="daftar" flush>
        <DataTable
          caption="Daftar jemaat"
          rows={items}
          rowKey={(m) => m.id}
          empty={<EmptyState title="Belum ada jemaat tercatat di cabang ini" />}
          columns={[
            {
              key: 'nama',
              header: 'Nama',
              primary: true,
              cell: (m) => (
                <Link
                  className="text-primary underline underline-offset-4"
                  href={`/admin/jemaat/${m.id}`}
                >
                  {m.fullName}
                </Link>
              ),
            },
            { key: 'keluarga', header: 'Keluarga', cell: (m) => m.householdName || '—' },
            {
              key: 'status',
              header: 'Status',
              width: 'w-44',
              cell: (m) => (
                <span className="flex flex-wrap gap-1.5">
                  <Badge>{BRANCH_STATUS_LABELS[m.branchStatus]}</Badge>
                  {m.lifeStatus === 'meninggal' && <Badge tone="warn">Almarhum/ah</Badge>}
                </span>
              ),
            },
          ]}
        />
        <AdminPagination paged={paged} href={href} noun="jemaat" />
      </Panel>
    </AdminPage>
  )
}
