import { ROW_BTN, ROW_BTN_DANGER } from '@/components/admin/FormParts'
import { BTN_PRIMARY, BTN_SECONDARY } from '@/components/ui'
import { AdminPage, Badge, EmptyState, NoAccess, Notice, Panel } from '@/components/admin/AdminPage'
import { DataTable } from '@/components/admin/DataTable'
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
    return <NoAccess title="Keuangan">Peran Anda belum diizinkan melihat keuangan.</NoAccess>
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
      title="Keuangan"
      description="Catatan kas sederhana per cabang. Yang dicatat total, bukan persembahan per orang."
      actions={
        <>
          {isAllBranches(user.grants) && (
            <Link className={BTN_SECONDARY} href={`/admin/keuangan/gabungan?bulan=${month}`}>
              Semua cabang
            </Link>
          )}
          <Link className={BTN_SECONDARY} href="/admin/keuangan/publik">
            Halaman publik &amp; rekening
          </Link>
        </>
      }
    >
      {q.galat && <Notice kind="error">{GALAT[q.galat] ?? 'Terjadi kesalahan.'}</Notice>}
      {q.ok === 'tutup' && <Notice kind="ok">Bulan ditutup. Catatannya kini terkunci.</Notice>}

      <nav
        aria-label="Bulan"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm"
      >
        <Link className={ROW_BTN} href={`/admin/keuangan?bulan=${shiftMonth(month, -1)}`}>
          ‹ Bulan sebelumnya
        </Link>
        <span className="text-px19 font-extrabold">
          {monthLabel(month)}
          {closed && (
            <span className="ml-2 align-middle">
              <Badge tone="warn">ditutup</Badge>
            </span>
          )}
        </span>
        <Link className={ROW_BTN} href={`/admin/keuangan?bulan=${shiftMonth(month, 1)}`}>
          Bulan berikutnya ›
        </Link>
      </nav>

      <ul aria-label="Ringkasan bulan ini" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stat('Saldo awal', rep.opening)}
        {stat('Total masuk', rep.masuk, 'text-green-800')}
        {stat('Total keluar', rep.keluar, 'text-red-800')}
        {stat('Saldo akhir', rep.closing, 'text-primary')}
      </ul>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Panel
          id="transaksi"
          title="Transaksi"
          flush
          actions={
            <a className={ROW_BTN} href={`/admin/keuangan/csv?bulan=${month}`}>
              Unduh CSV
            </a>
          }
        >
          <DataTable
            caption="Transaksi bulan ini"
            rows={txns}
            rowKey={(t) => t.id}
            empty={<EmptyState title="Belum ada transaksi di bulan ini" />}
            columns={[
              {
                key: 'tgl',
                header: 'Tanggal',
                primary: true,
                cell: (t) => TGL.format(new Date(`${t.occurredOn}T00:00:00Z`)),
              },
              { key: 'kat', header: 'Kategori', cell: (t) => byId.get(t.categoryId)?.name },
              { key: 'note', header: 'Keterangan', cell: (t) => t.note || '—' },
              {
                key: 'amt',
                header: 'Nominal',
                align: 'right',
                cell: (t) => {
                  const keluar = byId.get(t.categoryId)?.kind === 'keluar'
                  return (
                    <span className={`num font-semibold ${keluar ? 'text-red-800' : ''}`}>
                      {keluar ? '−' : '+'}
                      {rupiah(t.amount)}
                    </span>
                  )
                },
              },
              ...(canWrite && !closed
                ? [
                    {
                      key: 'act',
                      header: '',
                      align: 'right' as const,
                      cell: (t: (typeof txns)[number]) => (
                        <form action={deleteTransactionAction}>
                          <input type="hidden" name="id" value={t.id} />
                          <input type="hidden" name="bulan" value={month} />
                          <button type="submit" className={ROW_BTN_DANGER}>
                            Hapus
                          </button>
                        </form>
                      ),
                    },
                  ]
                : []),
            ]}
          />
        </Panel>

        <div className="flex flex-col gap-6">
          {canWrite && !closed && (
            <Panel id="baru" title="Catat transaksi">
              {active.length === 0 ? (
                <p>Tambahkan kategori dulu di bawah.</p>
              ) : (
                <form action={addTransactionAction} className="form-grid">
                  <input type="hidden" name="bulan" value={month} />
                  <label className="flex flex-col gap-1">
                    <span className="text-sm">Kategori</span>
                    <select name="categoryId" required>
                      {active.map((c) => (
                        <option key={c.id} value={c.id}>
                          {KIND_LABELS[c.kind]}: {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-sm">Tanggal</span>
                    <input name="occurredOn" type="date" required defaultValue={`${month}-01`} />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-sm">Nominal (rupiah)</span>
                    <input
                      name="amount"
                      inputMode="numeric"
                      required
                      maxLength={20}
                      placeholder="1.500.000"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-sm">Keterangan (tanpa nama jemaat)</span>
                    <input name="note" maxLength={200} />
                  </label>
                  <div>
                    <button type="submit" className={BTN_PRIMARY}>
                      Simpan
                    </button>
                  </div>
                </form>
              )}
            </Panel>
          )}

          <Panel id="laporan" title="Laporan bulan ini">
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
                  <ul className="divide-y divide-line">
                    {rep.byCategory[k].map((c) => (
                      <li key={c.categoryId} className="flex justify-between py-1.5">
                        <span>{c.name}</span>
                        <span className="num">{rupiah(c.total)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null,
            )}
          </Panel>
        </div>
      </div>

      {canWrite && (
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <Panel
            id="kategori"
            title="Kategori"
            flush
            actions={
              <form action={seedCategoriesAction}>
                <input type="hidden" name="bulan" value={month} />
                <button type="submit" className={ROW_BTN}>
                  Tambahkan kategori umum
                </button>
              </form>
            }
          >
            <DataTable
              caption="Kategori"
              rows={cats}
              rowKey={(c) => c.id}
              empty={<EmptyState title="Belum ada kategori" />}
              columns={[
                { key: 'name', header: 'Nama', primary: true, cell: (c) => c.name },
                { key: 'kind', header: 'Jenis', cell: (c) => KIND_LABELS[c.kind] },
                {
                  key: 'st',
                  header: 'Status',
                  cell: (c) =>
                    c.active ? <Badge tone="ok">aktif</Badge> : <Badge>(nonaktif)</Badge>,
                },
                {
                  key: 'act',
                  header: '',
                  align: 'right',
                  cell: (c) => (
                    <form action={toggleCategoryAction}>
                      <input type="hidden" name="id" value={c.id} />
                      <input type="hidden" name="bulan" value={month} />
                      <input type="hidden" name="active" value={c.active ? '0' : '1'} />
                      <button type="submit" className={ROW_BTN}>
                        {c.active ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </form>
                  ),
                },
              ]}
            />
            <form
              action={createCategoryAction}
              className="flex flex-wrap items-end gap-3 border-t border-line p-5"
            >
              <input type="hidden" name="bulan" value={month} />
              <label className="flex min-w-[10rem] flex-1 flex-col gap-1">
                <span className="text-sm">Nama kategori</span>
                <input name="name" required maxLength={60} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-sm">Jenis</span>
                <select name="kind">
                  <option value="masuk">Pemasukan</option>
                  <option value="keluar">Pengeluaran</option>
                </select>
              </label>
              <button type="submit" className={BTN_PRIMARY}>
                Tambah
              </button>
            </form>
          </Panel>

          <div className="flex flex-col gap-6">
            <Panel id="tutup" title="Tutup buku">
              {closed ? (
                <>
                  <p>Bulan ini sudah ditutup; transaksinya terkunci.</p>
                  {canReopen && month === latestClosed && (
                    <form action={reopenMonthAction}>
                      <input type="hidden" name="bulan" value={month} />
                      <button type="submit" className={BTN_SECONDARY}>
                        Buka kembali bulan ini
                      </button>
                    </form>
                  )}
                </>
              ) : (
                <form action={closeMonthAction}>
                  <input type="hidden" name="bulan" value={month} />
                  <button type="submit" className={BTN_SECONDARY}>
                    Tutup bulan {monthLabel(month)}
                  </button>
                </form>
              )}
              <p className="text-sm text-muted">
                Membuka kembali bulan hanya bisa dilakukan Admin Gereja dan tercatat di audit.
              </p>
            </Panel>

            <Panel id="awal" title="Saldo awal">
              <p>
                Saldo kas pada awal{' '}
                {settings.openingMonth === '1970-01'
                  ? 'bulan pertama yang dicatat'
                  : monthLabel(settings.openingMonth)}
                : {rupiah(settings.openingBalance)}. Hanya bisa diubah sebelum ada bulan yang
                ditutup.
              </p>
              <form action={saveOpeningAction} className="form-grid">
                <input type="hidden" name="bulan" value={month} />
                <label className="flex flex-col gap-1">
                  <span className="text-sm">Saldo (rupiah)</span>
                  <input
                    name="balance"
                    inputMode="numeric"
                    required
                    defaultValue={String(settings.openingBalance)}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-sm">Berlaku mulai bulan</span>
                  <input
                    name="awal"
                    type="month"
                    required
                    defaultValue={settings.openingMonth === '1970-01' ? now : settings.openingMonth}
                  />
                </label>
                <div>
                  <button type="submit" className={BTN_SECONDARY}>
                    Simpan saldo awal
                  </button>
                </div>
              </form>
            </Panel>
          </div>
        </div>
      )}
    </AdminPage>
  )
}
