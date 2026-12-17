import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const getMember = vi.fn()
const getFamily = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/data/members', () => ({ getMember: (...a: unknown[]) => getMember(...a) }))
vi.mock('@/lib/data/family', () => ({ getFamily: (...a: unknown[]) => getFamily(...a) }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
  notFound: () => {
    throw new Error('NOT_FOUND')
  },
}))

import Pohon from './page'

const ID = '11111111-1111-4111-8111-111111111111'
const page = async (id = ID) =>
  renderToStaticMarkup(await Pohon({ params: Promise.resolve({ id }) }))
const fam = (o: object) => ({
  parents: [],
  children: [],
  spouses: [],
  siblings: [],
  grandparents: [],
  grandchildren: [],
  ...o,
})

beforeEach(() => {
  getSession.mockReset().mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockReset().mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
  getMember.mockReset().mockResolvedValue({ id: ID, fullName: 'Siti' })
  getFamily.mockReset().mockResolvedValue(fam({}))
})

describe('/admin/jemaat/[id]/pohon', () => {
  it('tanpa keluarga: pesan; dengan keluarga: baris generasi bertaut, diri ditandai', async () => {
    expect(await page()).toContain('Belum ada keluarga yang ditautkan')
    getFamily.mockResolvedValue(
      fam({
        parents: [{ personId: 'p', fullName: 'Ayah', edgeId: 'e', subtype: 'kandung' }],
        children: [{ personId: 'c', fullName: 'Dewi', edgeId: 'e2', subtype: 'kandung' }],
      }),
    )
    const html = await page()
    expect(html).not.toContain('Belum ada keluarga')
    expect(html).toContain('href="/admin/jemaat/p"')
    expect(html).toContain('aria-current="page"')
    expect(html.indexOf('Orang tua')).toBeLessThan(html.indexOf('Generasi ini'))
    expect(html.indexOf('Generasi ini')).toBeLessThan(html.indexOf('>Anak<'))
  })
  it('id salah / tak ada → 404; tanpa sesi → masuk; tanpa izin → pesan', async () => {
    await expect(page('x')).rejects.toThrow('NOT_FOUND')
    getMember.mockResolvedValue(null)
    await expect(page()).rejects.toThrow('NOT_FOUND')
    getGrants.mockResolvedValue([])
    expect(await page()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(page()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})
