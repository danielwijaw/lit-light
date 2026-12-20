import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const f = vi.hoisted(() => ({
  addTransaction: vi.fn(),
  deleteTransaction: vi.fn(),
  createCategory: vi.fn(),
  setCategoryActive: vi.fn(),
  seedCategories: vi.fn(),
  saveOpening: vi.fn(),
  closeMonth: vi.fn(),
  reopenMonth: vi.fn(),
  listCategories: vi.fn(),
  listTransactions: vi.fn(),
  netBefore: vi.fn(),
  getSettings: vi.fn(),
  isClosed: vi.fn(),
  listClosedMonths: vi.fn(),
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/finance', () =>
  Object.fromEntries(Object.entries(f).map(([k, fn]) => [k, (...a: unknown[]) => fn(...a)])),
)
vi.mock('@/lib/auth/authorize', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth/authorize')>()),
  authorize: (...a: unknown[]) => authorize(...a),
}))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { ForbiddenError } from '@/lib/auth/authorize'
import { GET } from './csv/route'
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
import Keuangan from './page'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const fd = new FormData()
  for (const [k, v] of Object.entries(o)) fd.set(k, v)
  return fd
}
const tx = {
  categoryId: ID,
  occurredOn: '2027-01-10',
  amount: '1.500.000',
  note: 'kolekte',
  bulan: '2027-01',
}
const cats = [
  { id: ID, name: 'Persembahan', kind: 'masuk', active: true },
  { id: 'k2', name: 'Listrik', kind: 'keluar', active: false },
]

beforeEach(() => {
  for (const m of [getSession, getGrants, authorize, recordAudit, ...Object.values(f)])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
  authorize.mockResolvedValue({})
  f.addTransaction.mockResolvedValue('ok')
  f.deleteTransaction.mockResolvedValue('ok')
  f.createCategory.mockResolvedValue('ok')
  f.setCategoryActive.mockResolvedValue(true)
  f.seedCategories.mockResolvedValue(8)
  f.saveOpening.mockResolvedValue('ok')
  f.closeMonth.mockResolvedValue('ok')
  f.reopenMonth.mockResolvedValue('ok')
  f.listCategories.mockResolvedValue(cats)
  f.listTransactions.mockResolvedValue([])
  f.netBefore.mockResolvedValue(0)
  f.getSettings.mockResolvedValue({ openingBalance: 0, openingMonth: '1970-01' })
  f.isClosed.mockResolvedValue(false)
  f.listClosedMonths.mockResolvedValue([])
})

describe('aksi keuangan', () => {
  it('catat transaksi: izin finance.write; audit tanpa keterangan; kembali ke bulannya', async () => {
    await expect(addTransactionAction(form(tx))).rejects.toThrow(
      'REDIRECT:/admin/keuangan?bulan=2027-01',
    )
    expect(authorize).toHaveBeenCalledWith('finance.write', 'b1')
    expect(f.addTransaction).toHaveBeenCalledWith(
      'b1',
      { categoryId: ID, occurredOn: '2027-01-10', amount: 1_500_000, note: 'kolekte' },
      'u1',
    )
    const e = recordAudit.mock.calls[0][0]
    expect(e).toMatchObject({
      action: 'finance.transaction_added',
      details: { month: '2027-01', amount: 1_500_000 },
    })
    expect(JSON.stringify(e)).not.toContain('kolekte')
  })
  it('menolak transaksi: isian, ditutup, sebelum awal, kategori', async () => {
    await expect(addTransactionAction(form({ ...tx, amount: '0' }))).rejects.toThrow('galat=isian')
    f.addTransaction.mockResolvedValue('closed')
    await expect(addTransactionAction(form(tx))).rejects.toThrow('galat=tutup')
    f.addTransaction.mockResolvedValue('before_opening')
    await expect(addTransactionAction(form(tx))).rejects.toThrow('galat=awal')
    f.addTransaction.mockResolvedValue('bad_category')
    await expect(addTransactionAction(form(tx))).rejects.toThrow('galat=kategori')
    expect(recordAudit).not.toHaveBeenCalled()
  })
  it('gerbang: tanpa sesi, tanpa cabang, tanpa izin, galat lain', async () => {
    const run = () => deleteTransactionAction(form({ id: ID, bulan: '2027-01' }))
    getSession.mockResolvedValue(null)
    await expect(run()).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([])
    await expect(run()).rejects.toThrow('galat=izin')
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    authorize.mockRejectedValue(new ForbiddenError('finance.write'))
    await expect(run()).rejects.toThrow('galat=izin')
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(run()).rejects.toThrow('DB mati')
  })
  it('hapus transaksi, kategori, contoh, saldo awal', async () => {
    await expect(deleteTransactionAction(form({ id: ID, bulan: '2027-01' }))).rejects.toThrow(
      'bulan=2027-01',
    )
    expect(recordAudit).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'finance.transaction_deleted' }),
    )
    await expect(deleteTransactionAction(form({ id: 'x', bulan: '2027-01' }))).rejects.toThrow(
      'galat=isian',
    )
    f.deleteTransaction.mockResolvedValue('closed')
    await expect(deleteTransactionAction(form({ id: ID }))).rejects.toThrow('galat=tutup')
    f.deleteTransaction.mockResolvedValue('not_found')
    await expect(deleteTransactionAction(form({ id: ID }))).rejects.toThrow('galat=isian')

    await expect(createCategoryAction(form({ name: 'Diakonia', kind: 'keluar' }))).rejects.toThrow(
      'REDIRECT:/admin/keuangan',
    )
    await expect(createCategoryAction(form({ name: '', kind: 'keluar' }))).rejects.toThrow(
      'galat=isian',
    )
    f.createCategory.mockResolvedValue('exists')
    await expect(createCategoryAction(form({ name: 'Diakonia', kind: 'keluar' }))).rejects.toThrow(
      'galat=ada',
    )
    await expect(toggleCategoryAction(form({ id: ID, active: '1' }))).rejects.toThrow('REDIRECT')
    expect(recordAudit).toHaveBeenLastCalledWith(
      expect.objectContaining({ details: { active: true } }),
    )
    await expect(toggleCategoryAction(form({ id: 'x' }))).rejects.toThrow('galat=isian')
    f.setCategoryActive.mockResolvedValue(false)
    await expect(toggleCategoryAction(form({ id: ID }))).rejects.toThrow('galat=isian')
    await expect(seedCategoriesAction(form({}))).rejects.toThrow('REDIRECT')
    expect(recordAudit).toHaveBeenLastCalledWith(expect.objectContaining({ details: { added: 8 } }))

    await expect(saveOpeningAction(form({ balance: '-1.000', awal: '2027-01' }))).rejects.toThrow(
      'bulan=2027-01',
    )
    expect(f.saveOpening).toHaveBeenCalledWith('b1', -1000, '2027-01')
    await expect(saveOpeningAction(form({ balance: 'x', awal: '2027-01' }))).rejects.toThrow(
      'galat=isian',
    )
    f.saveOpening.mockResolvedValue('closed')
    await expect(saveOpeningAction(form({ balance: '1', awal: '2027-01' }))).rejects.toThrow(
      'galat=tutup',
    )
    f.saveOpening.mockResolvedValue('has_earlier')
    await expect(saveOpeningAction(form({ balance: '1', awal: '2027-01' }))).rejects.toThrow(
      'galat=sebelum',
    )
  })
  it('tutup buku: hasil → pesan; bulan wajib', async () => {
    await expect(closeMonthAction(form({ bulan: '2027-01' }))).rejects.toThrow('ok=tutup')
    expect(f.closeMonth).toHaveBeenCalledWith(
      'b1',
      '2027-01',
      'u1',
      expect.stringMatching(/^\d{4}-\d{2}$/),
    )
    for (const [r, g] of [
      ['already', 'tutup'],
      ['future', 'belum'],
      ['prev_open', 'urut'],
      ['before_opening', 'awal'],
    ]) {
      f.closeMonth.mockResolvedValue(r)
      await expect(closeMonthAction(form({ bulan: '2027-01' }))).rejects.toThrow(`galat=${g}`)
    }
    await expect(closeMonthAction(form({}))).rejects.toThrow('galat=isian')
  })
  it('buka kembali: butuh giving.approve (admin), bukan bendahara', async () => {
    await expect(reopenMonthAction(form({ bulan: '2027-01' }))).rejects.toThrow(
      'REDIRECT:/admin/keuangan?bulan=2027-01',
    )
    expect(authorize).toHaveBeenCalledWith('giving.approve', 'b1')
    expect(recordAudit).toHaveBeenLastCalledWith(
      expect.objectContaining({ action: 'finance.month_reopened' }),
    )
    f.reopenMonth.mockResolvedValue('later_closed')
    await expect(reopenMonthAction(form({ bulan: '2027-01' }))).rejects.toThrow('galat=urutbuka')
    await expect(reopenMonthAction(form({}))).rejects.toThrow('galat=isian')
    authorize.mockRejectedValue(new ForbiddenError('giving.approve'))
    await expect(reopenMonthAction(form({ bulan: '2027-01' }))).rejects.toThrow('galat=izin')
  })
  it('format audit sah', async () => {
    await expect(closeMonthAction(form({ bulan: '2027-01' }))).rejects.toThrow()
    await expect(addTransactionAction(form(tx))).rejects.toThrow()
    for (const [e] of recordAudit.mock.calls)
      expect((e as { action: string }).action).toMatch(/^[a-z]+(\.[a-z_]+)+$/)
  })
})

describe('halaman keuangan', () => {
  const render = async (q = {}) =>
    renderToStaticMarkup(await Keuangan({ searchParams: Promise.resolve(q) }))
  it('laporan, transaksi, kategori, formulir (bendahara)', async () => {
    f.getSettings.mockResolvedValue({ openingBalance: 1000, openingMonth: '2027-01' })
    f.netBefore.mockResolvedValue(500)
    f.listTransactions.mockResolvedValue([
      { id: 't1', categoryId: ID, occurredOn: '2027-01-10', amount: 300, note: 'kolekte' },
      { id: 't2', categoryId: 'k2', occurredOn: '2027-01-12', amount: 100, note: '' },
    ])
    const html = await render({ bulan: '2027-01', galat: 'tutup', ok: 'tutup' })
    expect(html).toContain('Saldo awal')
    expect(html).toContain('Rp 1.500')
    expect(html).toContain('Rp 1.700')
    expect(html).toContain('Persembahan')
    expect(html).toContain('kolekte')
    expect(html).toContain('sudah ditutup')
    expect(html).toContain('Bulan ditutup')
    expect(html).toContain('Catat transaksi')
    expect(html).toContain('Tutup bulan Januari 2027')
    expect(html).toContain('/admin/keuangan/csv?bulan=2027-01')
    expect(html).toContain('(nonaktif)')
    expect(html).not.toContain('Buka kembali')
    expect(html).toContain('/admin/keuangan/publik')
    expect(html).not.toContain('Semua cabang')
  })
  it('bulan ditutup: tanpa formulir/hapus; admin bisa buka kembali bulan terakhir saja', async () => {
    f.isClosed.mockResolvedValue(true)
    f.listClosedMonths.mockResolvedValue(['2027-01'])
    f.listTransactions.mockResolvedValue([
      { id: 't1', categoryId: ID, occurredOn: '2027-01-10', amount: 300, note: '' },
    ])
    getGrants.mockResolvedValue([{ role: 'church_admin', branchId: 'b1' }])
    const html = await render({ bulan: '2027-01' })
    expect(html).toContain('>ditutup<')
    expect(html).not.toContain('Semua cabang')
    expect(html).not.toContain('Catat transaksi')
    expect(html).not.toContain('>Hapus<')
    expect(html).toContain('Buka kembali bulan ini')
    expect(await render({ bulan: '2027-02' })).not.toContain('Buka kembali bulan ini')
  })
  it('tanpa kategori aktif → petunjuk; bulan rusak/sebelum awal → bulan valid; galat tak dikenal', async () => {
    f.listCategories.mockResolvedValue([])
    f.getSettings.mockResolvedValue({ openingBalance: 0, openingMonth: '2027-05' })
    const html = await render({ bulan: '2027-01', galat: 'aneh' })
    expect(html).toContain('Tambahkan kategori dulu')
    expect(html).toContain('Mei 2027')
    expect(html).toContain('Terjadi kesalahan')
    expect(await render({ bulan: 'ngawur' })).toContain('Laporan bulan ini')
  })
  it('tanpa sesi → masuk; tanpa izin → pesan; gembala tak melihat; hanya baca tanpa formulir', async () => {
    getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    expect(await render()).toContain('belum diizinkan')
    getGrants.mockResolvedValue([])
    expect(await render()).toContain('belum diizinkan')
  })
})

describe('CSV', () => {
  const get = (url = 'http://x/admin/keuangan/csv?bulan=2027-01') => GET(new Request(url))
  it('berisi transaksi dan ringkasan; rumus dinetralkan; tak di-cache', async () => {
    f.listTransactions.mockResolvedValue([
      { id: 't1', categoryId: ID, occurredOn: '2027-01-10', amount: 300, note: '=cmd|x' },
    ])
    const res = await get()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toContain('keuangan-2027-01.csv')
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    const body = await res.text()
    expect(body).toContain("2027-01-10,masuk,Persembahan,300,'=cmd|x")
    expect(body).toContain('Saldo akhir,,,300,')
  })
  it('401 tanpa sesi, 403 tanpa izin, 400 bulan rusak', async () => {
    getSession.mockResolvedValue(null)
    expect((await get()).status).toBe(401)
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect((await get()).status).toBe(403)
    getGrants.mockResolvedValue([])
    expect((await get()).status).toBe(403)
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect((await get('http://x/csv?bulan=2027-13')).status).toBe(400)
    expect((await get('http://x/csv')).status).toBe(400)
  })
})
