import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getChurchProfile = vi.fn()
vi.mock('next/server', () => ({ connection: async () => {} }))
vi.mock('@/lib/data/site', async () => ({
  getSiteChrome: async () => (await import('../../tests/helpers/site')).fakeSite,
}))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/data/retention', () => ({
  getRetention: async () => ({
    guestMonths: 6,
    prayerClosedDays: 30,
    prayerOpenMonths: 9,
    requestClosedDays: 45,
    requestOpenMonths: 8,
  }),
}))
vi.mock('@/lib/data/church', () => ({ getChurchProfile: () => getChurchProfile() }))

import { PrivasiContent } from './PrivasiContent'

beforeEach(() => getChurchProfile.mockReset())

describe('Kebijakan Privasi', () => {
  it('memakai nama gereja, masa simpan, dan menyatakan tanpa NIK', async () => {
    getChurchProfile.mockResolvedValue({ name: 'GKI Contoh' })
    const html = renderToStaticMarkup(await PrivasiContent())
    expect(html).toContain('GKI Contoh')
    expect(html).toContain('30 hari')
    expect(html).toContain('9 bulan')
    expect(html).toContain('6 bulan')
    expect(html).toContain('45 hari')
    expect(html).toContain('tidak</strong> menyimpan NIK')
  })

  it('tanpa profil gereja memakai kata umum', async () => {
    getChurchProfile.mockResolvedValue(null)
    expect(renderToStaticMarkup(await PrivasiContent())).toContain('gereja kami')
  })
})
