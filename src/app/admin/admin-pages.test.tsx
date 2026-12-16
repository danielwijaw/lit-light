import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getChurchProfile = vi.fn()
let mock = false
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/church', () => ({ getChurchProfile: () => getChurchProfile() }))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ USE_MOCK_DATA: mock }) }))
vi.mock('./masuk/actions', () => ({ signInAction: vi.fn(), signOutAction: vi.fn() }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import AdminHome from './page'
import MasukPage from './masuk/page'

beforeEach(() => {
  mock = false
  getSession.mockReset()
  getChurchProfile.mockReset()
})

describe('/admin/masuk', () => {
  it('menampilkan form tanpa catatan demo di mode database', async () => {
    const html = renderToStaticMarkup(await MasukPage({ searchParams: Promise.resolve({}) }))
    expect(html).toContain('Masuk pengurus')
    expect(html).not.toContain('Mode demo')
    expect(html).not.toContain('role="alert"')
  })

  it('mode mock menampilkan akun demo; galat menampilkan pesan', async () => {
    mock = true
    const html = renderToStaticMarkup(
      await MasukPage({ searchParams: Promise.resolve({ galat: '1' }) }),
    )
    expect(html).toContain('Mode demo')
    expect(html).toContain('admin@demo.litlight.test')
    expect(html).toContain('belum tepat')
  })
})

describe('/admin', () => {
  it('tanpa sesi → ke halaman masuk', async () => {
    getSession.mockResolvedValue(null)
    await expect(AdminHome()).rejects.toThrow('REDIRECT:/admin/masuk')
  })

  it('menampilkan sapaan, profil gereja, dan jadwal', async () => {
    getSession.mockResolvedValue({ user: { name: 'Budi' } })
    getChurchProfile.mockResolvedValue({
      name: 'Gereja Contoh',
      tagline: 'Salam',
      serviceTimes: [{ dayOfWeek: 0, startTime: '07:00', label: 'Ibadah Raya' }],
    })
    const html = renderToStaticMarkup(await AdminHome())
    expect(html).toContain('Shalom, Budi')
    expect(html).toContain('Gereja Contoh')
    expect(html).toContain('Minggu, 07.00 — Ibadah Raya')
    expect(html).not.toContain('Mode demo')
  })

  it('mode mock menampilkan banner demo; tanpa data gereja menampilkan ajakan', async () => {
    mock = true
    getSession.mockResolvedValue({ user: { name: 'Budi' } })
    getChurchProfile.mockResolvedValue(null)
    const html = renderToStaticMarkup(await AdminHome())
    expect(html).toContain('Mode demo')
    expect(html).toContain('Belum ada data gereja')
  })
})
