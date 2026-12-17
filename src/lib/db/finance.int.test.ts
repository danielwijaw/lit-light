import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const PUSAT = DEMO_BRANCHES[0].id
const LAIN = DEMO_BRANCHES[1].id

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  for (const t of [
    'finance_transactions',
    'finance_periods',
    'finance_settings',
    'finance_categories',
  ])
    await db.pool.query(`DELETE FROM ${t}`)
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

async function setup() {
  const d = await import('@/lib/data/finance')
  await d.createCategory(PUSAT, { name: 'Persembahan', kind: 'masuk' })
  await d.createCategory(PUSAT, { name: 'Listrik', kind: 'keluar' })
  const all = await d.listCategories(PUSAT)
  const masuk = all.find((c) => c.kind === 'masuk')!
  const keluar = all.find((c) => c.kind === 'keluar')!
  const add = (c: { id: string }, occurredOn: string, amount: number, note = '') =>
    d.addTransaction(PUSAT, { categoryId: c.id, occurredOn, amount, note }, 'u1')
  return { d, masuk, keluar, add }
}

describe('keuangan di Postgres sungguhan', () => {
  it('kategori: kembar per jenis, nonaktif, contoh, batas cabang', async () => {
    const { d, masuk } = await setup()
    expect(await d.createCategory(PUSAT, { name: 'PERSEMBAHAN', kind: 'masuk' })).toBe('exists')
    expect(await d.createCategory(PUSAT, { name: 'Persembahan', kind: 'keluar' })).toBe('ok')
    expect(await d.setCategoryActive(LAIN, masuk.id, false)).toBe(false)
    expect(await d.setCategoryActive(PUSAT, masuk.id, false)).toBe(true)
    expect((await d.listCategories(PUSAT, true)).map((c) => c.id)).not.toContain(masuk.id)
    expect(await d.seedCategories(LAIN)).toBeGreaterThanOrEqual(8)
    expect(await d.seedCategories(LAIN)).toBe(0)
  })
  it('transaksi → saldo bergulir → laporan; hapus; batas cabang', async () => {
    const { d, masuk, keluar, add } = await setup()
    expect(await d.saveOpening(PUSAT, 1000, '2027-01')).toBe('ok')
    expect(await add(masuk, '2027-01-05', 500, 'kolekte')).toBe('ok')
    expect(await add(keluar, '2027-01-20', 200)).toBe('ok')
    expect(await add(masuk, '2027-02-03', 700)).toBe('ok')
    const jan = await d.listTransactions(PUSAT, '2027-01')
    expect(jan.map((t) => [t.occurredOn, t.amount, t.note])).toEqual([
      ['2027-01-05', 500, 'kolekte'],
      ['2027-01-20', 200, ''],
    ])
    expect(await d.netBefore(PUSAT, '2027-02')).toBe(300)
    expect(await d.netBefore(PUSAT, '2027-03')).toBe(1000)
    expect(await d.listTransactions(LAIN, '2027-01')).toEqual([])
    expect(await d.deleteTransaction(LAIN, jan[0].id)).toBe('not_found')
    expect(await d.deleteTransaction(PUSAT, jan[0].id)).toBe('ok')
    expect(await d.deleteTransaction(PUSAT, jan[0].id)).toBe('not_found')
    expect(await d.getSettings(PUSAT)).toEqual({ openingBalance: 1000, openingMonth: '2027-01' })
    expect(await d.getSettings(LAIN)).toEqual({ openingBalance: 0, openingMonth: '1970-01' })
  })
  it('menolak kategori nonaktif/asing, sebelum bulan awal, saldo awal setelah ada transaksi lebih awal', async () => {
    const { d, masuk, add } = await setup()
    await d.saveOpening(PUSAT, 0, '2027-01')
    expect(await add({ id: '00000000-0000-4000-8000-000000000999' }, '2027-01-05', 1)).toBe(
      'bad_category',
    )
    expect(await add(masuk, '2026-12-31', 1)).toBe('before_opening')
    await add(masuk, '2027-01-10', 1)
    expect(await d.saveOpening(PUSAT, 5, '2027-03')).toBe('has_earlier')
    await d.setCategoryActive(PUSAT, masuk.id, false)
    expect(await add(masuk, '2027-01-05', 1)).toBe('bad_category')
  })
  it('tutup buku berurutan, mengunci, buka kembali hanya yang terakhir; basis data menolak nominal ≤ 0', async () => {
    const { d, masuk, add } = await setup()
    await d.saveOpening(PUSAT, 0, '2027-01')
    await add(masuk, '2027-01-05', 10)
    await add(masuk, '2027-02-05', 10)
    expect(await d.closeMonth(PUSAT, '2027-02', 'u1', '2027-03')).toBe('prev_open')
    expect(await d.closeMonth(PUSAT, '2027-03', 'u1', '2027-03')).toBe('future')
    expect(await d.closeMonth(PUSAT, '2026-12', 'u1', '2027-03')).toBe('before_opening')
    expect(await d.closeMonth(PUSAT, '2027-01', 'u1', '2027-03')).toBe('ok')
    expect(await d.closeMonth(PUSAT, '2027-01', 'u1', '2027-03')).toBe('already')
    expect(await add(masuk, '2027-01-25', 1)).toBe('closed')
    const [t] = await d.listTransactions(PUSAT, '2027-01')
    expect(await d.deleteTransaction(PUSAT, t.id)).toBe('closed')
    expect(await d.saveOpening(PUSAT, 1, '2027-01')).toBe('closed')
    expect(await d.closeMonth(PUSAT, '2027-02', 'u1', '2027-03')).toBe('ok')
    expect(await d.listClosedMonths(PUSAT)).toEqual(['2027-01', '2027-02'])
    expect(await d.isClosed(LAIN, '2027-01')).toBe(false)
    expect(await d.reopenMonth(PUSAT, '2027-01')).toBe('later_closed')
    expect(await d.reopenMonth(PUSAT, '2027-02')).toBe('ok')
    expect(await d.reopenMonth(PUSAT, '2027-02')).toBe('not_closed')
    await expect(
      db.pool.query(
        'INSERT INTO finance_transactions (branch_id, category_id, occurred_on, amount) VALUES ($1, $2, $3, 0)',
        [PUSAT, masuk.id, '2027-05-01'],
      ),
    ).rejects.toThrow()
  })
  it('laporan cabang untuk gabungan: per cabang, saldo bergulir, sebelum bulan awal kosong', async () => {
    const { d, masuk, keluar, add } = await setup()
    await d.saveOpening(PUSAT, 1000, '2027-01')
    await add(masuk, '2027-01-05', 500)
    await add(keluar, '2027-01-06', 100)
    expect((await d.branchMonthReport(PUSAT, '2027-01')).report).toMatchObject({
      opening: 1000,
      masuk: 500,
      keluar: 100,
      closing: 1400,
    })
    expect((await d.branchMonthReport(PUSAT, '2027-02')).report.opening).toBe(1400)
    expect((await d.branchMonthReport(PUSAT, '2026-12')).report).toMatchObject({
      opening: 0,
      closing: 0,
    })
    expect((await d.branchMonthReport(LAIN, '2027-01')).report).toMatchObject({
      opening: 0,
      masuk: 0,
      closing: 0,
    })
    await d.closeMonth(PUSAT, '2027-01', 'u1', '2027-03')
    expect((await d.branchMonthReport(PUSAT, '2027-01')).closed).toBe(true)
  })
})
