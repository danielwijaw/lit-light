import Link from 'next/link'
import { redirect } from 'next/navigation'
import { isAllBranches, managedBranchId } from '@/lib/auth/branch'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import {
  isClosed,
  listCategories,
  listClosedMonths,
  listTransactions,
  getSettings,
  netBefore,
} from '@/lib/data/finance'
import { getGrants } from '@/lib/data/grants'
import { monthReport } from '@/lib/finance/report'
import { KIND_LABELS, monthLabel, monthSchema, rupiah, shiftMonth } from '@/lib/finance/schema'
import { jakartaDate } from '@/lib/weeks/content'
import {
  addTransactionAction,
  closeMonthAction,
  createCategoryAction,
  deleteTransactionAction,
  reopenMonthAction,
  saveOpeningAction,
  seedCategoriesAction,
  toggleCategoryAction,
} from './actions'

// Data keuangan gereja: per permintaan, tanpa cache bersama.
export const instant = false

const GALAT: Record<string, string> = {
  izin: 'Peran Anda belum diizinkan untuk tindakan itu.',
  isian: 'Isian belum tepat. Nominal harus angka bulat lebih dari nol.',
  kategori: 'Kategori tidak ditemukan atau sudah nonaktif.',
  tutup: 'Bulan itu sudah ditutup, jadi catatannya tidak bisa diubah.',
  awal: 'Tanggal itu sebelum bulan saldo awal.',
  ada: 'Kategori itu sudah ada.',
  sebelum: 'Sudah ada transaksi sebelum bulan awal itu.',
  belum: 'Bulan yang belum berakhir tidak bisa ditutup.',
  urut: 'Tutup bulan sebelumnya dulu.',
  urutbuka: 'Hanya bulan tertutup yang paling akhir yang bisa dibuka kembali.',
}
const field = 'min-h-12 rounded-xl border border-primary/40 bg-card px-3'
const TGL = new Intl.DateTimeFormat('id-ID', { timeZone: 'UTC', day: 'numeric', month: 'short' })

export default async function Keuangan({
  searchParams,
}: {
  searchParams: Promise<{ bulan?: string; galat?: string; ok?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const user = { id: session.user.id, grants: await getGrants(session.user.id) }
  const branchId = await managedBranchId(user.grants)
  if (!branchId || !can(user, 'finance.read', branchId)) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-2xl font-semibold text-primary">Keuangan</h1>
        <p>Peran Anda belum diizinkan melihat keuangan.</p>
      </main>
    )
  }
  const canWrite = can(user, 'finance.write', branchId)
  const canReopen = can(user, 'giving.approve', branchId)

  const q = await searchParams
  const now = jakartaDate(new Date()).slice(0, 7)
  const settings = await getSettings(branchId)
  const parsed = monthSchema.safeParse(q.bulan)
  const month = parsed.success
    ? parsed.data < settings.openingMonth
      ? settings.openingMonth
      : parsed.data
    : now < settings.openingMonth
      ? settings.openingMonth
      : now

  const [cats, txns, before, closed, closedList] = await Promise.all([
    listCategories(branchId),
    listTransactions(branchId, month),
    netBefore(branchId, month),
    isClosed(branchId, month),
    listClosedMonths(branchId),
  ])
  const rep = monthReport(settings.openingBalance, before, txns, cats)
  const byId = new Map(cats.map((c) => [c.id, c]))
  const active = cats.filter((c) => c.active)
  const latestClosed = closedList.at(-1)

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-6 py-12">
      <h1 className="text-2xl font-semibold text-primary">Keuangan</h1>
      <p>Catatan kas sederhana per cabang. Yang dicatat total, bukan persembahan per orang.</p>
      {q.galat && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[q.galat] ?? 'Terjadi kesalahan.'}
        </p>
      )}
      {q.ok === 'tutup' && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          Bulan ditutup. Catatannya kini terkunci.
        </p>
      )}

      <p className="flex flex-wrap gap-4">
        <Link className="inline-flex min-h-12 items-center underline" href="/admin/keuangan/publik">
          Halaman publik &amp; rekening
        </Link>
        {isAllBranches(user.grants) && (
          <Link
            className="inline-flex min-h-12 items-center underline"
            href={`/admin/keuangan/gabungan?bulan=${month}`}
          >
            Semua cabang
          </Link>
        )}
      </p>

      <nav aria-label="Bulan" className="flex flex-wrap items-center gap-4">
        <Link
          className="inline-flex min-h-12 items-center underline"
          href={`/admin/keuangan?bulan=${shiftMonth(month, -1)}`}
        >
          Bulan sebelumnya
        </Link>
        <span className="text-lg font-semibold">
          {monthLabel(month)}
          {closed ? ' · ditutup' : ''}
        </span>
        <Link
          className="inline-flex min-h-12 items-center underline"
          href={`/admin/keuangan?bulan=${shiftMonth(month, 1)}`}
        >
          Bulan berikutnya
        </Link>
      </nav>

      <section aria-labelledby="laporan" className="rounded-2xl bg-card p-5">
        <h2 id="laporan" className="mb-2 text-xl font-semibold text-primary">
          Laporan bulan ini
        </h2>
        <dl className="grid grid-cols-2 gap-y-1">
          <dt>Saldo awal</dt>
          <dd className="text-right">{rupiah(rep.opening)}</dd>
          <dt>Total masuk</dt>
          <dd className="text-right">{rupiah(rep.masuk)}</dd>
          <dt>Total keluar</dt>
          <dd className="text-right">{rupiah(rep.keluar)}</dd>
          <dt className="font-semibold">Saldo akhir</dt>
          <dd className="text-right font-semibold">{rupiah(rep.closing)}</dd>
        </dl>
        {(['masuk', 'keluar'] as const).map((k) =>
          rep.byCategory[k].length > 0 ? (
            <div key={k} className="mt-4">
              <h3 className="font-semibold">{KIND_LABELS[k]} per kategori</h3>
              <ul>
                {rep.byCategory[k].map((c) => (
                  <li key={c.categoryId} className="flex justify-between">
                    <span>{c.name}</span>
                    <span>{rupiah(c.total)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null,
        )}
        <p className="mt-4 flex flex-wrap gap-4">
          <a
            className="inline-flex min-h-12 items-center underline"
            href={`/admin/keuangan/csv?bulan=${month}`}
          >
            Unduh CSV
          </a>
        </p>
      </section>

      <section aria-labelledby="transaksi">
        <h2 id="transaksi" className="mb-2 text-xl font-semibold text-primary">
          Transaksi
        </h2>
        {txns.length === 0 ? (
          <p>Belum ada transaksi di bulan ini.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {txns.map((t) => {
              const c = byId.get(t.categoryId)
              return (
                <li
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-card p-3"
                >
                  <span>
                    {TGL.format(new Date(`${t.occurredOn}T00:00:00Z`))} · {c?.name}
                    {t.note ? ` — ${t.note}` : ''}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className={c?.kind === 'keluar' ? 'text-red-800' : ''}>
                      {c?.kind === 'keluar' ? '−' : '+'}
                      {rupiah(t.amount)}
                    </span>
                    {canWrite && !closed && (
                      <form action={deleteTransactionAction}>
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="bulan" value={month} />
                        <button type="submit" className="min-h-12 px-3 text-red-800 underline">
                          Hapus
                        </button>
                      </form>
                    )}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {canWrite && !closed && (
        <section aria-labelledby="baru" className="rounded-2xl bg-card p-5">
          <h2 id="baru" className="mb-3 text-xl font-semibold text-primary">
            Catat transaksi
          </h2>
          {active.length === 0 ? (
            <p>Tambahkan kategori dulu di bawah.</p>
          ) : (
            <form action={addTransactionAction} className="flex flex-col gap-3">
              <input type="hidden" name="bulan" value={month} />
              <label className="flex flex-col gap-1">
                <span className="text-sm">Kategori</span>
                <select name="categoryId" required className={field}>
                  {active.map((c) => (
                    <option key={c.id} value={c.id}>
                      {KIND_LABELS[c.kind]}: {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-sm">Tanggal</span>
                <input
                  name="occurredOn"
                  type="date"
                  required
                  defaultValue={`${month}-01`}
                  className={field}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-sm">Nominal (rupiah)</span>
                <input
                  name="amount"
                  inputMode="numeric"
                  required
                  maxLength={20}
                  placeholder="1.500.000"
                  className={field}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-sm">Keterangan (tanpa nama jemaat)</span>
                <input name="note" maxLength={200} className={field} />
              </label>
              <button
                type="submit"
                className="min-h-12 self-start rounded-xl bg-primary px-6 text-on-primary"
              >
                Simpan
              </button>
            </form>
          )}
        </section>
      )}

      {canWrite && (
        <section aria-labelledby="tutup" className="flex flex-col gap-3">
          <h2 id="tutup" className="text-xl font-semibold text-primary">
            Tutup buku
          </h2>
          {closed ? (
            <>
              <p>Bulan ini sudah ditutup; transaksinya terkunci.</p>
              {canReopen && month === latestClosed && (
                <form action={reopenMonthAction}>
                  <input type="hidden" name="bulan" value={month} />
                  <button type="submit" className="min-h-12 rounded-xl border border-primary px-6">
                    Buka kembali bulan ini
                  </button>
                </form>
              )}
            </>
          ) : (
            <form action={closeMonthAction}>
              <input type="hidden" name="bulan" value={month} />
              <button type="submit" className="min-h-12 rounded-xl border border-primary px-6">
                Tutup bulan {monthLabel(month)}
              </button>
            </form>
          )}
          <p className="text-sm">
            Membuka kembali bulan hanya bisa dilakukan Admin Gereja dan tercatat di audit.
          </p>
        </section>
      )}

      {canWrite && (
        <section aria-labelledby="kategori" className="flex flex-col gap-3 rounded-2xl bg-card p-5">
          <h2 id="kategori" className="text-xl font-semibold text-primary">
            Kategori
          </h2>
          <form action={seedCategoriesAction}>
            <input type="hidden" name="bulan" value={month} />
            <button type="submit" className="min-h-12 rounded-xl border border-primary px-6">
              Tambahkan kategori umum
            </button>
          </form>
          <ul>
            {cats.map((c) => (
              <li key={c.id} className="flex items-center justify-between">
                <span>
                  {KIND_LABELS[c.kind]}: {c.name}
                  {c.active ? '' : ' (nonaktif)'}
                </span>
                <form action={toggleCategoryAction}>
                  <input type="hidden" name="id" value={c.id} />
                  <input type="hidden" name="bulan" value={month} />
                  <input type="hidden" name="active" value={c.active ? '0' : '1'} />
                  <button type="submit" className="min-h-12 px-3 underline">
                    {c.active ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </form>
              </li>
            ))}
          </ul>
          <form action={createCategoryAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="bulan" value={month} />
            <label className="flex flex-col gap-1">
              <span className="text-sm">Nama kategori</span>
              <input name="name" required maxLength={60} className={field} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm">Jenis</span>
              <select name="kind" className={field}>
                <option value="masuk">Pemasukan</option>
                <option value="keluar">Pengeluaran</option>
              </select>
            </label>
            <button type="submit" className="min-h-12 rounded-xl bg-primary px-6 text-on-primary">
              Tambah
            </button>
          </form>
        </section>
      )}

      {canWrite && (
        <section aria-labelledby="awal" className="flex flex-col gap-3 rounded-2xl bg-card p-5">
          <h2 id="awal" className="text-xl font-semibold text-primary">
            Saldo awal
          </h2>
          <p>
            Saldo kas pada awal{' '}
            {settings.openingMonth === '1970-01'
              ? 'bulan pertama yang dicatat'
              : monthLabel(settings.openingMonth)}
            : {rupiah(settings.openingBalance)}. Hanya bisa diubah sebelum ada bulan yang ditutup.
          </p>
          <form action={saveOpeningAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="bulan" value={month} />
            <label className="flex flex-col gap-1">
              <span className="text-sm">Saldo (rupiah)</span>
              <input
                name="balance"
                inputMode="numeric"
                required
                defaultValue={String(settings.openingBalance)}
                className={field}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm">Berlaku mulai bulan</span>
              <input
                name="awal"
                type="month"
                required
                defaultValue={settings.openingMonth === '1970-01' ? now : settings.openingMonth}
                className={field}
              />
            </label>
            <button type="submit" className="min-h-12 rounded-xl border border-primary px-6">
              Simpan saldo awal
            </button>
          </form>
        </section>
      )}
    </main>
  )
}
