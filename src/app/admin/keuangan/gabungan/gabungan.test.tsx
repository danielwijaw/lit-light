import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const branchMonthReport = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/branches', () => ({
  listBranches: async () => [
    { id: 'b1', name: 'Pusat' },
    { id: 'b2', name: 'Timur' },
  ],
}))
vi.mock('@/lib/data/finance', () => ({
  branchMonthReport: (...a: unknown[]) => branchMonthReport(...a),
}))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { GET } from './csv/route'
import Gabungan from './page'

const rep = (masuk: number, keluar: number) => ({
  closed: masuk > 100,
  report: {
    opening: 10,
    closing: 10 + masuk - keluar,
    masuk,
    keluar,
    byCategory: {
      masuk: masuk ? [{ categoryId: 'a', name: 'Persembahan', total: masuk }] : [],
      keluar: keluar ? [{ categoryId: 'b', name: 'Listrik', total: keluar }] : [],
    },
  },
})
const admin = [{ role: 'church_admin', branchId: null }]

beforeEach(() => {
  for (const m of [getSession, getGrants, branchMonthReport]) m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue(admin)
  branchMonthReport.mockImplementation(async (b: string) =>
    b === 'b1' ? rep(500, 200) : rep(50, 0),
  )
})

describe('keuangan gabungan', () => {
  const render = async (q = {}) =>
    renderToStaticMarkup(await Gabungan({ searchParams: Promise.resolve(q) }))
  it('menampilkan gabungan dan tiap cabang beserta status tutup', async () => {
    const html = await render({ bulan: '2027-01' })
    expect(branchMonthReport).toHaveBeenCalledWith('b1', '2027-01')
    expect(html).toContain('Januari 2027')
    expect(html).toContain('Rp 550')
    expect(html).toContain('>Pusat<')
    expect(html).toContain('>ditutup<')
    expect(html).toContain('>belum ditutup<')
    expect(html).toContain('Persembahan')
    expect(html).toContain('/admin/keuangan/gabungan/csv?bulan=2027-01')
    expect(await render({ bulan: 'rusak' })).toContain('Unduh CSV gabungan')
  })
  it('bukan Admin Gereja lintas cabang → ditolak; tanpa sesi → masuk', async () => {
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await render()).toContain('Hanya Admin Gereja')
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: null }])
    expect(await render()).toContain('Unduh CSV gabungan')
    getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})

describe('CSV gabungan', () => {
  const get = (url = 'http://x/csv?bulan=2027-01') => GET(new Request(url))
  it('baris per cabang, gabungan, dan kategori; tak di-cache', async () => {
    const res = await get()
    expect(res.status).toBe(200)
    expect(res.headers.get('content-disposition')).toContain('keuangan-gabungan-2027-01.csv')
    expect(res.headers.get('cache-control')).toBe('private, no-store')
    const body = await res.text()
    expect(body).toContain('Pusat,10,500,200,310,ditutup')
    expect(body).toContain('Gabungan,20,550,200,370,')
    expect(body).toContain('masuk,Persembahan,550')
  })
  it('401, 403, 400', async () => {
    getSession.mockResolvedValue(null)
    expect((await get()).status).toBe(401)
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect((await get()).status).toBe(403)
    getGrants.mockResolvedValue(admin)
    expect((await get('http://x/csv')).status).toBe(400)
  })
})
