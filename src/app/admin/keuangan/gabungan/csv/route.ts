import { isAllBranches } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { listBranches } from '@/lib/data/branches'
import { branchMonthReport } from '@/lib/data/finance'
import { getGrants } from '@/lib/data/grants'
import { consolidate } from '@/lib/finance/consolidate'
import { toCsv } from '@/lib/finance/report'
import { monthSchema } from '@/lib/finance/schema'

/** CSV gabungan semua cabang untuk satu bulan; hanya pemegang `finance.read` lintas cabang. */
export async function GET(req: Request) {
  const session = await getSession()
  if (!session) return new Response('Masuk dulu', { status: 401 })
  const grants = await getGrants(session.user.id)
  if (!isAllBranches(grants) || !can({ grants }, 'finance.read', null))
    return new Response('Tidak diizinkan', { status: 403 })
  const m = monthSchema.safeParse(new URL(req.url).searchParams.get('bulan'))
  if (!m.success) return new Response('Bulan tidak sah', { status: 400 })

  const rows = await Promise.all(
    (await listBranches()).map(async (b) => ({
      branchId: b.id,
      name: b.name,
      ...(await branchMonthReport(b.id, m.data)),
    })),
  )
  const all = consolidate(rows)
  const out: (string | number)[][] = [
    ['Cabang', 'Saldo awal (Rp)', 'Masuk (Rp)', 'Keluar (Rp)', 'Saldo akhir (Rp)', 'Status'],
    ...rows.map((b) => [
      b.name,
      b.report.opening,
      b.report.masuk,
      b.report.keluar,
      b.report.closing,
      b.closed ? 'ditutup' : 'belum ditutup',
    ]),
    ['Gabungan', all.opening, all.masuk, all.keluar, all.closing, ''],
    [],
    ['Jenis', 'Kategori (gabungan)', 'Nominal (Rp)'],
    ...(['masuk', 'keluar'] as const).flatMap((k) =>
      all.byCategory[k].map((c) => [k, c.name, c.total]),
    ),
  ]
  return new Response(toCsv(out), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="keuangan-gabungan-${m.data}.csv"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
