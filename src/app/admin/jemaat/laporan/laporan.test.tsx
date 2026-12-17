import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const listAllMembers = vi.fn()
const listCombinedMembers = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/data/members', () => ({
  listAllMembers: (...a: unknown[]) => listAllMembers(...a),
  listCombinedMembers: () => listCombinedMembers(),
}))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import Laporan from './page'

const row = (o: object) => ({
  id: 'i' + Math.random(),
  fullName: 'Nama',
  nickname: '',
  sex: null,
  birthDay: null,
  birthMonth: null,
  birthYear: null,
  wa: '',
  lifeStatus: 'hidup',
  baptizedOn: null,
  sidiOn: null,
  marriedOn: null,
  branchStatus: 'simpatisan',
  household: null,
  anonymizedAt: null,
  archive: null,
  ...o,
})

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-09-30T20:00:00Z')) // 1 Okt 03:00 WIB
  getSession.mockReset().mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockReset().mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
  listAllMembers.mockReset()
  listCombinedMembers.mockReset()
})
afterEach(() => vi.useRealTimers())

describe('/admin/jemaat/laporan', () => {
  it('kosong: semua bagian punya pesan kosong', async () => {
    listAllMembers.mockResolvedValue([])
    const html = renderToStaticMarkup(await Laporan({ searchParams: Promise.resolve({}) }))
    for (const t of [
      'Tidak ada yang berulang tahun',
      'Tidak ada ulang tahun pernikahan',
      'Belum ada lansia',
      'Tidak ada yang masuk usia',
      'Semua anak sudah',
      'Belum ada rumah tangga',
    ])
      expect(html).toContain(t)
  })

  it('bulan memakai WIB; daftar orang bertaut ke detail', async () => {
    listAllMembers.mockResolvedValue([
      row({ id: 'a', fullName: 'Lansia', birthYear: 1940, birthMonth: 10, birthDay: 5 }),
      row({ id: 'b', fullName: 'Tanpa Hari', birthMonth: 10 }),
      row({ fullName: 'Kecil', birthYear: 2020, household: { id: 'h', name: 'Kel', address: '' } }),
      row({ fullName: 'Rani', birthYear: 2012, birthMonth: 1 }),
      row({ fullName: 'Menikah', marriedOn: '2000-10-02', branchStatus: 'tetap' }),
    ])
    const html = renderToStaticMarkup(await Laporan({ searchParams: Promise.resolve({}) }))
    expect(html).toContain('Ulang tahun bulan Oktober')
    expect(html).toContain('href="/admin/jemaat/a"')
    expect(html).toContain('tanggal 5')
    expect(html).toContain('tanggal belum diisi')
    expect(html).toContain('Menikah — tanggal 2, tahun ke-26')
    expect(html).toContain('Kel — 1 orang, 1 anak')
    expect(html).toContain('Simpatisan')
    expect(html).toContain('Rani')
  })

  it('tanpa sesi → masuk; tanpa izin/cabang → pesan', async () => {
    getSession.mockResolvedValue(null)
    await expect(Laporan({ searchParams: Promise.resolve({}) })).rejects.toThrow(
      'REDIRECT:/admin/masuk',
    )
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([])
    expect(renderToStaticMarkup(await Laporan({ searchParams: Promise.resolve({}) }))).toContain(
      'belum diizinkan',
    )
    expect(listAllMembers).not.toHaveBeenCalled()
  })
})

describe('/admin/jemaat/laporan gabungan', () => {
  it('Admin Gereja: ?cabang=semua memakai daftar gabungan; selain itu satu cabang', async () => {
    getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    listCombinedMembers.mockResolvedValue([row({ fullName: 'Satu Kali', birthMonth: 10 })])
    const html = renderToStaticMarkup(
      await Laporan({ searchParams: Promise.resolve({ cabang: 'semua' }) }),
    )
    expect(html).toContain('semua cabang')
    expect(html).toContain('Satu Kali')
    expect(html).toContain('Lihat satu cabang saja')
    expect(listAllMembers).not.toHaveBeenCalled()
    listAllMembers.mockResolvedValue([])
    const single = renderToStaticMarkup(await Laporan({ searchParams: Promise.resolve({}) }))
    expect(single).toContain('Lihat gabungan semua cabang')
    expect(single).toContain('Cabang yang dikelola')
  })
  it('bukan Admin Gereja: ?cabang=semua diabaikan', async () => {
    listAllMembers.mockResolvedValue([])
    const html = renderToStaticMarkup(
      await Laporan({ searchParams: Promise.resolve({ cabang: 'semua' }) }),
    )
    expect(html).not.toContain('semua cabang')
    expect(html).not.toContain('Lihat gabungan')
    expect(listCombinedMembers).not.toHaveBeenCalled()
  })
})
