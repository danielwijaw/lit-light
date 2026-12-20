import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const createPrayer = vi.fn()
const getPrimaryBranchId = vi.fn()
vi.mock('@/lib/data/prayer', () => ({ createPrayer: (...a: unknown[]) => createPrayer(...a) }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: () => getPrimaryBranchId() }))
vi.mock('next/server', () => ({ connection: vi.fn(async () => {}) }))
vi.mock('@/lib/data/site', async () => ({
  getSiteChrome: async () => (await import('../../../tests/helpers/site')).fakeSite,
}))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { MintaDidoakanContent } from '@/components/MintaDidoakanContent'
import { submitPrayerAction } from './actions'
import DoaPage from './page'

const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const ok = { body: 'Doakan saya', name: '', wa: '', consent: 'on' }

beforeEach(() => {
  createPrayer.mockReset().mockResolvedValue('ok')
  getPrimaryBranchId.mockReset().mockResolvedValue('b1')
})

describe('submitPrayerAction', () => {
  it('simpan dan alihkan tanpa data pribadi di URL', async () => {
    await expect(submitPrayerAction(form(ok))).rejects.toThrow('REDIRECT:/doa?terima=1')
    expect(createPrayer).toHaveBeenCalledWith(
      'b1',
      expect.objectContaining({ body: 'Doakan saya', name: null }),
    )
  })
  it('honeypot dibalas sukses tanpa menyimpan; isian tak sah; tanpa cabang; ramai', async () => {
    await expect(submitPrayerAction(form({ ...ok, website: 'x' }))).rejects.toThrow('terima=1')
    await expect(submitPrayerAction(form({ ...ok, consent: '' }))).rejects.toThrow('galat=isian')
    expect(createPrayer).not.toHaveBeenCalled()
    getPrimaryBranchId.mockResolvedValue(null)
    await expect(submitPrayerAction(form(ok))).rejects.toThrow('galat=layanan')
    getPrimaryBranchId.mockResolvedValue('b1')
    createPrayer.mockResolvedValue('throttled')
    await expect(submitPrayerAction(form(ok))).rejects.toThrow('galat=ramai')
  })
})

describe('halaman /doa', () => {
  it('formulir: pokok doa, persetujuan, izin warta; pesan galat', async () => {
    const html = renderToStaticMarkup(await MintaDidoakanContent({ terima: false, galat: 'ramai' }))
    expect(html).toContain('Kembali ke </span>Minta didoakan') // header alur: tombol kembali
    expect(html).toContain('name="body"')
    expect(html).toContain('name="shareInBulletin"')
    expect(html).toContain('name="consent"')
    expect(html).toContain('Sedang banyak permohonan')
    expect(
      renderToStaticMarkup(await MintaDidoakanContent({ terima: false, galat: 'zzz' })),
    ).toContain('Terjadi kesalahan')
  })
  it('terima → ucapan terima kasih tanpa formulir', async () => {
    const html = renderToStaticMarkup(await MintaDidoakanContent({ terima: true }))
    expect(html).toContain('Terima kasih')
    expect(html).not.toContain('<form')
  })
  it('halaman membaca query', async () => {
    const el = await DoaPage({ searchParams: Promise.resolve({ terima: '1' }) })
    expect(el).toBeTruthy()
  })
})
