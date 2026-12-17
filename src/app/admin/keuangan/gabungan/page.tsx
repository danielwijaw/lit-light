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
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Keuangan semua cabang</h1>
        <p>Hanya Admin Gereja yang bisa melihat gabungan semua cabang.</p>
        <Link className="underline" href="/admin/keuangan">
          Kembali ke Keuangan
        </Link>
      </main>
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

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <h1 className="text-2xl font-semibold text-primary">Keuangan semua cabang</h1>
      <p>Hanya dibaca. Mengubah catatan dilakukan di cabang masing-masing.</p>
      <Link className="underline" href="/admin/keuangan">
        ← Keuangan cabang
      </Link>
      <nav aria-label="Bulan" className="flex flex-wrap items-center gap-4">
        <Link
          className="inline-flex min-h-12 items-center underline"
          href={`/admin/keuangan/gabungan?bulan=${shiftMonth(month, -1)}`}
        >
          Bulan sebelumnya
        </Link>
        <span className="text-lg font-semibold">{monthLabel(month)}</span>
        <Link
          className="inline-flex min-h-12 items-center underline"
          href={`/admin/keuangan/gabungan?bulan=${shiftMonth(month, 1)}`}
        >
          Bulan berikutnya
        </Link>
      </nav>

      <section aria-labelledby="total" className="rounded-2xl bg-card p-5">
        <h2 id="total" className="mb-2 text-xl font-semibold text-primary">
          Gabungan
        </h2>
        <dl className="grid grid-cols-2 gap-y-1">
          <dt>Saldo awal</dt>
          <dd className="text-right">{rupiah(all.opening)}</dd>
          <dt>Total masuk</dt>
          <dd className="text-right">{rupiah(all.masuk)}</dd>
          <dt>Total keluar</dt>
          <dd className="text-right">{rupiah(all.keluar)}</dd>
          <dt className="font-semibold">Saldo akhir</dt>
          <dd className="text-right font-semibold">{rupiah(all.closing)}</dd>
        </dl>
        {(['masuk', 'keluar'] as const).map((k) =>
          all.byCategory[k].length > 0 ? (
            <div key={k} className="mt-4">
              <h3 className="font-semibold">{KIND_LABELS[k]} per kategori</h3>
              <ul>
                {all.byCategory[k].map((c) => (
                  <li key={c.name} className="flex justify-between">
                    <span>{c.name}</span>
                    <span>{rupiah(c.total)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null,
        )}
      </section>

      <section aria-labelledby="cabang">
        <h2 id="cabang" className="mb-2 text-xl font-semibold text-primary">
          Per cabang
        </h2>
        <ul className="flex flex-col gap-2">
          {rows.map((b) => (
            <li key={b.branchId} className="rounded-xl bg-card p-3">
              <p className="font-semibold">
                {b.name}
                {b.closed ? ' · ditutup' : ' · belum ditutup'}
              </p>
              <p>
                Masuk {rupiah(b.report.masuk)} · Keluar {rupiah(b.report.keluar)} · Saldo akhir{' '}
                {rupiah(b.report.closing)}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <a
        className="inline-flex min-h-12 items-center underline"
        href={`/admin/keuangan/gabungan/csv?bulan=${month}`}
      >
        Unduh CSV gabungan
      </a>
    </main>
  )
}
