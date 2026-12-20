import { BTN_SECONDARY } from '@/components/ui'
import { ROW_BTN } from '@/components/admin/FormParts'
import { DataTable } from '@/components/admin/DataTable'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isAllBranches } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listBranches } from '@/lib/data/branches'
import { branchMonthReport } from '@/lib/data/finance'
import { getGrants } from '@/lib/data/grants'
import { consolidate } from '@/lib/finance/consolidate'
import { KIND_LABELS, monthLabel, monthSchema, rupiah, shiftMonth } from '@/lib/finance/schema'
import { jakartaDate } from '@/lib/weeks/content'
import { AdminPage, Badge, NoAccess, Panel } from '@/components/admin/AdminPage'

// Keuangan semua cabang: per permintaan, tanpa cache bersama.
export const instant = false

export default async function Gabungan({
  searchParams,
}: {
  searchParams: Promise<{ bulan?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  if (!isAllBranches(user.grants) || !can(user, 'finance.read', null)) {
    return (
      <NoAccess title="Keuangan semua cabang">
        Hanya Admin Gereja yang bisa melihat gabungan semua cabang.
      </NoAccess>
    )
  }
  const q = await searchParams
  const parsed = monthSchema.safeParse(q.bulan)
  const month = parsed.success ? parsed.data : jakartaDate(new Date()).slice(0, 7)
  const branches = await listBranches()
  const rows = await Promise.all(
    branches.map(async (b) => ({
      branchId: b.id,
      name: b.name,
      ...(await branchMonthReport(b.id, month)),
    })),
  )
  const all = consolidate(rows)

  const stat = (label: string, value: number, tone = '') => (
    <li className="flex flex-col gap-1 rounded-2xl border border-line bg-surface p-5 shadow-sm">
      <span className="text-px15 font-semibold text-muted">{label}</span>
      <span className={`num text-[1.75rem] font-extrabold leading-none ${tone}`}>
        {rupiah(value)}
      </span>
    </li>
  )

  return (
    <AdminPage
      title="Keuangan semua cabang"
      description="Hanya dibaca. Mengubah catatan dilakukan di cabang masing-masing."
      back={{ href: '/admin/keuangan', label: 'Keuangan cabang' }}
      actions={
        <a className={BTN_SECONDARY} href={`/admin/keuangan/gabungan/csv?bulan=${month}`}>
          Unduh CSV gabungan
        </a>
      }
    >
      <nav
        aria-label="Bulan"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm"
      >
        <Link className={ROW_BTN} href={`/admin/keuangan/gabungan?bulan=${shiftMonth(month, -1)}`}>
          ‹ Bulan sebelumnya
        </Link>
        <span className="text-px19 font-extrabold">{monthLabel(month)}</span>
        <Link className={ROW_BTN} href={`/admin/keuangan/gabungan?bulan=${shiftMonth(month, 1)}`}>
          Bulan berikutnya ›
        </Link>
      </nav>

      <ul aria-label="Ringkasan gabungan" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stat('Saldo awal', all.opening)}
        {stat('Total masuk', all.masuk, 'text-green-800')}
        {stat('Total keluar', all.keluar, 'text-red-800')}
        {stat('Saldo akhir', all.closing, 'text-primary')}
      </ul>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel id="cabang" title="Per cabang" flush>
          <DataTable
            caption="Keuangan per cabang"
            rows={rows}
            rowKey={(b) => b.branchId}
            columns={[
              { key: 'name', header: 'Cabang', primary: true, cell: (b) => b.name },
              {
                key: 'st',
                header: 'Status',
                cell: (b) =>
                  b.closed ? <Badge tone="ok">ditutup</Badge> : <Badge>belum ditutup</Badge>,
              },
              { key: 'in', header: 'Masuk', align: 'right', cell: (b) => rupiah(b.report.masuk) },
              {
                key: 'out',
                header: 'Keluar',
                align: 'right',
                cell: (b) => rupiah(b.report.keluar),
              },
              {
                key: 'end',
                header: 'Saldo akhir',
                align: 'right',
                cell: (b) => <b>{rupiah(b.report.closing)}</b>,
              },
            ]}
          />
        </Panel>

        <Panel id="total" title="Gabungan per kategori">
          {(['masuk', 'keluar'] as const).map((k) =>
            all.byCategory[k].length > 0 ? (
              <div key={k}>
                <h3 className="font-semibold">{KIND_LABELS[k]} per kategori</h3>
                <ul className="divide-y divide-line">
                  {all.byCategory[k].map((c) => (
                    <li key={c.name} className="flex justify-between py-1.5">
                      <span>{c.name}</span>
                      <span className="num">{rupiah(c.total)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null,
          )}
          {all.byCategory.masuk.length + all.byCategory.keluar.length === 0 && (
            <p className="text-muted">Belum ada transaksi di bulan ini.</p>
          )}
        </Panel>
      </div>
    </AdminPage>
  )
}
