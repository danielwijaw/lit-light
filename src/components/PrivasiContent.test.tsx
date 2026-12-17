import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getChurchProfile = vi.fn()
vi.mock('next/server', () => ({ connection: async () => {} }))
vi.mock('@/lib/data/church', () => ({ getChurchProfile: () => getChurchProfile() }))

import { PrivasiContent } from './PrivasiContent'

beforeEach(() => getChurchProfile.mockReset())

describe('Kebijakan Privasi', () => {
  it('memakai nama gereja, masa simpan, dan menyatakan tanpa NIK', async () => {
    getChurchProfile.mockResolvedValue({ name: 'GKI Contoh' })
    const html = renderToStaticMarkup(await PrivasiContent())
    expect(html).toContain('GKI Contoh')
    expect(html).toContain('90 hari')
    expect(html).toContain('12 bulan')
    expect(html).toContain('tidak</strong> menyimpan NIK')
  })

  it('tanpa profil gereja memakai kata umum', async () => {
    getChurchProfile.mockResolvedValue(null)
    expect(renderToStaticMarkup(await PrivasiContent())).toContain('gereja kami')
  })
})
