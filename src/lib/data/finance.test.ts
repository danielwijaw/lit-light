import { afterEach, describe, expect, it, vi } from 'vitest'

async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries({
    BETTER_AUTH_SECRET: 'x'.repeat(32),
    NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
    USE_MOCK_DATA: 'true',
  }))
    vi.stubEnv(k, v)
  const d = await import('./finance')
  d.resetMockFinance()
  await d.createCategory('b1', { name: 'Persembahan', kind: 'masuk' })
  await d.createCategory('b1', { name: 'Listrik', kind: 'keluar' })
  const all = await d.listCategories('b1')
  const masuk = all.find((c) => c.kind === 'masuk')!
  const keluar = all.find((c) => c.kind === 'keluar')!
  const add = (c: { id: string }, occurredOn: string, amount: number) =>
    d.addTransaction('b1', { categoryId: c.id, occurredOn, amount, note: '' }, 'u1')
  return { d, masuk, keluar, add }
}
afterEach(() => vi.unstubAllEnvs())

describe('kategori (mock)', () => {
  it('buat, kembar per jenis ditolak (jenis berbeda boleh), nonaktif, cabang terpisah, contoh sekali', async () => {
    const { d } = await load()
    expect(await d.createCategory('b1', { name: 'persembahan', kind: 'masuk' })).toBe('exists')
    expect(await d.createCategory('b1', { name: 'Persembahan', kind: 'keluar' })).toBe('ok')
    expect(await d.createCategory('b2', { name: 'Persembahan', kind: 'masuk' })).toBe('ok')
    const [c] = await d.listCategories('b1')
    expect(c).not.toHaveProperty('branchId')
    expect(await d.setCategoryActive('b1', c.id, false)).toBe(true)
    expect(await d.setCategoryActive('b2', c.id, false)).toBe(false)
    expect((await d.listCategories('b1', true)).map((x) => x.id)).not.toContain(c.id)
    const n = await d.seedCategories('b3')
    expect(n).toBeGreaterThanOrEqual(8)
    expect(await d.seedCategories('b3')).toBe(0)
  })
})

describe('transaksi & laporan (mock)', () => {
  it('tambah, daftar per bulan, saldo bergulir dari saldo awal, hapus', async () => {
    const { d, masuk, keluar, add } = await load()
    expect(await d.saveOpening('b1', 1000, '2027-01')).toBe('ok')
    expect(await add(masuk, '2027-01-05', 500)).toBe('ok')
    expect(await add(keluar, '2027-01-20', 200)).toBe('ok')
    expect(await add(masuk, '2027-02-03', 700)).toBe('ok')
    expect((await d.listTransactions('b1', '2027-01')).map((t) => t.amount)).toEqual([500, 200])
    expect(await d.netBefore('b1', '2027-01')).toBe(0)
    expect(await d.netBefore('b1', '2027-02')).toBe(300)
    expect(await d.netBefore('b1', '2027-03')).toBe(1000)
    expect(await d.listTransactions('b2', '2027-01')).toEqual([])
    const [t] = await d.listTransactions('b1', '2027-02')
    expect(await d.deleteTransaction('b2', t.id)).toBe('not_found')
    expect(await d.deleteTransaction('b1', t.id)).toBe('ok')
    expect(await d.deleteTransaction('b1', t.id)).toBe('not_found')
  })
  it('menolak: kategori nonaktif/asing, sebelum bulan awal', async () => {
    const { d, masuk, add } = await load()
    await d.saveOpening('b1', 0, '2027-01')
    expect(await add({ id: 'tak-ada' }, '2027-01-05', 1)).toBe('bad_category')
    expect(await add(masuk, '2026-12-31', 1)).toBe('before_opening')
    await d.setCategoryActive('b1', masuk.id, false)
    expect(await add(masuk, '2027-01-05', 1)).toBe('bad_category')
  })
  it('saldo awal: tak bisa jika ada transaksi sebelum bulan baru atau sudah ada bulan tertutup', async () => {
    const { d, masuk, add } = await load()
    expect(await d.saveOpening('b1', 5, '2027-01')).toBe('ok')
    await add(masuk, '2027-01-10', 1)
    expect(await d.saveOpening('b1', 5, '2027-03')).toBe('has_earlier')
    expect(await d.saveOpening('b1', 9, '2027-01')).toBe('ok')
    await d.closeMonth('b1', '2027-01', 'u1', '2027-03')
    expect(await d.saveOpening('b1', 1, '2027-01')).toBe('closed')
    expect((await d.getSettings('b1')).openingBalance).toBe(9)
    expect(await d.getSettings('b2')).toEqual({ openingBalance: 0, openingMonth: '1970-01' })
  })
})

describe('tutup buku (mock)', () => {
  it('berurutan, tidak untuk bulan berjalan/depan, mengunci transaksi, buka kembali hanya yang terakhir', async () => {
    const { d, masuk, add } = await load()
    await d.saveOpening('b1', 0, '2027-01')
    await add(masuk, '2027-01-05', 10)
    await add(masuk, '2027-02-05', 10)
    expect(await d.closeMonth('b1', '2026-12', 'u1', '2027-03')).toBe('before_opening')
    expect(await d.closeMonth('b1', '2027-02', 'u1', '2027-03')).toBe('prev_open')
    expect(await d.closeMonth('b1', '2027-03', 'u1', '2027-03')).toBe('future')
    expect(await d.closeMonth('b1', '2027-01', 'u1', '2027-03')).toBe('ok')
    expect(await d.closeMonth('b1', '2027-01', 'u1', '2027-03')).toBe('already')
    expect(await d.isClosed('b1', '2027-01')).toBe(true)
    expect(await add(masuk, '2027-01-25', 1)).toBe('closed')
    const [t] = await d.listTransactions('b1', '2027-01')
    expect(await d.deleteTransaction('b1', t.id)).toBe('closed')
    expect(await d.closeMonth('b1', '2027-02', 'u1', '2027-03')).toBe('ok')
    expect(await d.listClosedMonths('b1')).toEqual(['2027-01', '2027-02'])
    expect(await d.reopenMonth('b1', '2027-01')).toBe('later_closed')
    expect(await d.reopenMonth('b1', '2027-02')).toBe('ok')
    expect(await d.reopenMonth('b1', '2027-02')).toBe('not_closed')
    expect(await d.hasClosedPeriod('b1')).toBe(true)
    expect(await d.hasClosedPeriod('b2')).toBe(false)
  })
})

describe('laporan cabang untuk gabungan (mock)', () => {
  it('saldo bergulir; sebelum bulan awal kosong; status tutup', async () => {
    const { d, masuk, add } = await load()
    await d.saveOpening('b1', 1000, '2027-01')
    await add(masuk, '2027-01-05', 500)
    const jan = await d.branchMonthReport('b1', '2027-01')
    expect(jan).toMatchObject({
      closed: false,
      report: { opening: 1000, masuk: 500, closing: 1500 },
    })
    expect((await d.branchMonthReport('b1', '2027-02')).report.opening).toBe(1500)
    expect((await d.branchMonthReport('b1', '2026-12')).report).toMatchObject({
      opening: 0,
      masuk: 0,
      closing: 0,
    })
    await d.closeMonth('b1', '2027-01', 'u1', '2027-03')
    expect((await d.branchMonthReport('b1', '2027-01')).closed).toBe(true)
    expect((await d.branchMonthReport('b2', '2027-01')).report.closing).toBe(0)
  })
})
