import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  getSession: vi.fn(),
  getGrants: vi.fn(),
  listMarkedMedia: vi.fn(),
  getMarkedMedia: vi.fn(),
  get: vi.fn(),
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => h.getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: (...a: unknown[]) => h.getGrants(...a) }))
vi.mock('@/lib/data/media', () => ({
  listMarkedMedia: () => h.listMarkedMedia(),
  getMarkedMedia: (id: string) => h.getMarkedMedia(id),
}))
vi.mock('@/lib/storage', () => ({ getStorage: () => ({ get: (k: string) => h.get(k) }) }))
vi.mock('next/navigation', () => ({
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`)
  },
}))

import MediaBersihPage from './page'
import { GET } from './[id]/route'

const ADMIN = [{ role: 'church_admin', branchId: null }]
const ID = '00000000-0000-4000-8000-000000000001'
const ctx = (id: string) => ({ params: Promise.resolve({ id }) })
const req = new Request('http://x/admin/media-bersih/a')

beforeEach(() => {
  for (const f of Object.values(h)) f.mockReset()
  h.getSession.mockResolvedValue({ user: { id: 'u1' } })
  h.getGrants.mockResolvedValue(ADMIN)
})

describe('/admin/media-bersih', () => {
  it('halaman: wajib masuk, hanya Admin Gereja', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(MediaBersihPage()).rejects.toThrow('REDIRECT:/admin/masuk')
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    h.getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect(renderToStaticMarkup(await MediaBersihPage())).toContain('hanya untuk Admin Gereja')
  })

  it('halaman: kosong, dan daftar dengan tautan unduh + perkiraan tanggal hapus', async () => {
    h.listMarkedMedia.mockResolvedValue([])
    expect(renderToStaticMarkup(await MediaBersihPage())).toContain('Tidak ada gambar')
    h.listMarkedMedia.mockResolvedValue([
      { id: ID, key: 'k', bytes: 3000, markedAt: new Date('2026-12-20T05:00:00Z') },
    ])
    const html = renderToStaticMarkup(await MediaBersihPage())
    expect(html).toContain(`href="/admin/media-bersih/${ID}"`)
    expect(html).toContain('3 KB')
    expect(html).toContain('23 Desember 2026')
  })

  it('unduhan: 401 tanpa sesi, 403 bukan admin, 404 bila bukan berkas ditandai', async () => {
    h.getSession.mockResolvedValue(null)
    expect((await GET(req, ctx(ID))).status).toBe(401)
    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    h.getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect((await GET(req, ctx(ID))).status).toBe(403)
    h.getGrants.mockResolvedValue(ADMIN)
    expect((await GET(req, ctx('bukan-uuid'))).status).toBe(404)
    h.getMarkedMedia.mockResolvedValue(null)
    expect((await GET(req, ctx(ID))).status).toBe(404)
    h.getMarkedMedia.mockResolvedValue({ id: ID, key: 'k' })
    h.get.mockResolvedValue(null)
    expect((await GET(req, ctx(ID))).status).toBe(404)
  })

  it('unduhan: berkas dikirim sebagai lampiran tanpa cache', async () => {
    h.getMarkedMedia.mockResolvedValue({ id: ID, key: 'k' })
    h.get.mockResolvedValue({ bytes: new Uint8Array([1, 2]), mime: 'image/webp' })
    const r = await GET(req, ctx(ID))
    expect(r.status).toBe(200)
    expect(r.headers.get('Content-Disposition')).toContain(`gambar-${ID}.webp`)
    expect(r.headers.get('Cache-Control')).toBe('no-store')
  })
})
