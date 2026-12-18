import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ cacheLife: () => {}, cacheTag: () => {} }))
vi.mock('next/server', () => ({ connection: async () => {} }))
const data = vi.hoisted(() => ({ items: [] as unknown[], wa: '6281234567890' }))
vi.mock('@/lib/data/church', () => ({
  getChurchProfile: async () => ({ name: 'Gereja X', officeWa: data.wa }),
}))
vi.mock('@/lib/data/komsel', () => ({ listActiveKomsel: async () => data.items }))
vi.mock('@/lib/data/pages', () => ({ listMenu: async () => [] }))

import { joinLink, KomselContent, KomselView } from './KomselContent'
import type { Komsel } from '@/lib/komsel/schema'

const k = (o: Partial<Komsel>): Komsel => ({
  id: 'i1',
  branchId: 'b1',
  branchName: 'Pusat',
  name: 'Komsel Terang',
  dayOfWeek: 5,
  startTime: '19:00',
  area: 'Kelurahan Utara',
  description: 'Santai',
  leaderNickname: 'Kak Dimas',
  status: 'aktif',
  ...o,
})
const view = (all: Komsel[], filter = {}, officeWa = '6281234567890', query = {}) =>
  renderToStaticMarkup(
    <KomselView
      churchName="G"
      officeWa={officeWa}
      menu={[]}
      all={all}
      filter={filter}
      query={query}
    />,
  )

describe('KomselView', () => {
  it('kosong: pesan, tanpa form', () => {
    const html = view([])
    expect(html).toContain('Belum ada komsel yang tampil')
    expect(html).not.toContain('<form')
  })
  it('menampilkan jumlah, kartu, dan tombol WhatsApp ke kantor (tanpa nomor pribadi)', () => {
    const html = view([k({}), k({ id: 'i2', name: 'Komsel Dua' })])
    expect(html).toContain('Ada 2 komsel')
    expect(html).toContain('Jumat, pukul 19.00')
    expect(html).toContain('Pemimpin: Kak Dimas')
    expect(html).toContain('https://wa.me/6281234567890?text=')
    expect(html).not.toContain('Semua cabang') // satu cabang: tanpa saringan cabang
  })
  it('tanpa WA kantor: arahan ke kantor, tanpa tombol', () => {
    const html = view([k({ leaderNickname: '', description: '' })], {}, '')
    expect(html).toContain('tanyakan ke kantor gereja')
    expect(html).not.toContain('wa.me')
  })
  it('banyak cabang: saringan cabang dan judul per cabang', () => {
    const html = view([k({}), k({ id: 'i2', branchId: 'b2', branchName: 'Timur' })])
    expect(html).toContain('Semua cabang')
    expect(html).toContain('>Timur<')
  })
  it('saringan tanpa hasil → petunjuk dan tautan lihat semua; nilai query tetap terisi', () => {
    const html = view([k({})], { area: 'zzz' }, '6281', { wilayah: 'zzz' })
    expect(html).toContain('Belum ada komsel yang cocok')
    expect(html).toContain('value="zzz"')
  })
  it('joinLink menyandikan nama komsel', () => {
    expect(joinLink('62', 'A & B')).toContain('A%20%26%20B')
  })
})

describe('KomselContent', () => {
  it('membaca data ber-cache, menerapkan saringan dari query', async () => {
    data.items = [k({}), k({ id: 'i2', name: 'Komsel Dua', dayOfWeek: 3, area: 'Timur' })]
    const html = renderToStaticMarkup(
      await KomselContent({ searchParams: Promise.resolve({ hari: '3' }) }),
    )
    expect(html).toContain('Komsel Dua')
    expect(html).not.toContain('Komsel Terang')
    expect(html).toContain('Gereja X')
  })
})
