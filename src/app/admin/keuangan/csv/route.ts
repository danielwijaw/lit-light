import { managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listCategories, listTransactions, getSettings, netBefore } from '@/lib/data/finance'
import { getGrants } from '@/lib/data/grants'
import { monthReport, toCsv } from '@/lib/finance/report'
import { monthSchema } from '@/lib/finance/schema'

/** Ekspor CSV satu bulan (finance.read). Sel yang diawali rumus dinetralkan. */
export async function GET(req: Request) {
  const session = await getSession()
  if (!session) return new Response('Masuk dulu', { status: 401 })
  const grants = await getGrants(session.user.id)
  const branchId = await managedBranchId(grants)
  if (!branchId || !can({ grants }, 'finance.read', branchId))
    return new Response('Tidak diizinkan', { status: 403 })
  const m = monthSchema.safeParse(new URL(req.url).searchParams.get('bulan'))
  if (!m.success) return new Response('Bulan tidak sah', { status: 400 })

  const [cats, txns, before, settings] = await Promise.all([
    listCategories(branchId),
    listTransactions(branchId, m.data),
    netBefore(branchId, m.data),
    getSettings(branchId),
  ])
  const rep = monthReport(settings.openingBalance, before, txns, cats)
  const byId = new Map(cats.map((c) => [c.id, c]))
  const rows: (string | number)[][] = [
    ['Tanggal', 'Jenis', 'Kategori', 'Nominal (Rp)', 'Keterangan'],
    ...txns.map((t) => [
      t.occurredOn,
      byId.get(t.categoryId)?.kind ?? '',
      byId.get(t.categoryId)?.name ?? '',
      t.amount,
      t.note,
    ]),
    [],
    ['Saldo awal', '', '', rep.opening, ''],
    ['Total masuk', '', '', rep.masuk, ''],
    ['Total keluar', '', '', rep.keluar, ''],
    ['Saldo akhir', '', '', rep.closing, ''],
  ]
  return new Response(toCsv(rows), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="keuangan-${m.data}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
