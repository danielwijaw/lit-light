import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const countNewRequests = vi.fn()
const countPending = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getRawSession: () => getSession() }))
const countUnread = vi.fn()
vi.mock('@/lib/data/staff-notifications', () => ({
  countUnread: (...a: unknown[]) => countUnread(...a),
}))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/church', () => ({ getChurchProfile: async () => ({ name: 'Gereja Uji' }) }))
vi.mock('@/lib/data/branches', () => ({
  listBranches: async () => [
    { id: 'b1', name: 'Pusat' },
    { id: 'b2', name: 'Timur' },
  ],
}))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/data/giving', () => ({ countPending: (...a: unknown[]) => countPending(...a) }))
vi.mock('@/lib/data/services', () => ({
  countNewRequests: (...a: unknown[]) => countNewRequests(...a),
}))
vi.mock('next/navigation', () => ({ usePathname: () => '/admin/minggu' }))
vi.mock('./masuk/actions', () => ({ signOutAction: vi.fn() }))

import AdminLayout from './layout'
import { AdminNav } from './AdminNav'

// Shell async di balik Suspense: panggil lewat anak pertamanya.
const shell = async (child = 'isi') => {
  const el = AdminLayout({ children: child }) as unknown as {
    props: { children: { type: (p: { children: string }) => Promise<unknown>; props: object } }
  }
  const { type, props } = el.props.children
  return renderToStaticMarkup((await type(props as { children: string })) as never)
}

beforeEach(() => {
  getSession.mockReset().mockResolvedValue({ user: { id: 'u1', name: 'Rina' } })
  getGrants.mockReset().mockResolvedValue([{ role: 'church_admin', branchId: null }])
  countNewRequests.mockReset().mockResolvedValue(0)
  countPending.mockReset().mockResolvedValue(0)
  countUnread.mockReset().mockResolvedValue(0)
})

describe('/admin layout', () => {
  it('dibungkus Suspense', () => {
    expect(renderToStaticMarkup(<AdminLayout>x</AdminLayout>)).toBeDefined()
  })
  it('dengan sesi: sidebar berisi kelompok menu dan isi halaman', async () => {
    const html = await shell()
    expect(html).toContain('data-admin')
    expect(html).toContain('Menu pengurus')
    for (const t of [
      'Mingguan',
      'Jemaat',
      'Situs',
      'Pengaturan',
      'Siapkan Minggu',
      'Keluar',
      'Gereja Uji',
      'Rina',
      'Lihat situs',
    ])
      expect(html).toContain(t)
    expect(html).toContain('isi')
  })
  it('lencana pengajuan baru dan usulan rekening', async () => {
    countNewRequests.mockResolvedValue(3)
    countPending.mockResolvedValue(2)
    const html = await shell()
    expect(html).toMatch(/Pengajuan<\/span><span[^>]*>3</)
    expect(html).toMatch(/Keuangan<\/span><span[^>]*>2</)
  })
  it('notifikasi belum dibaca tampil sebagai lencana di menu Notifikasi milik akun ini', async () => {
    countUnread.mockResolvedValue(4)
    const html = await shell()
    expect(html).toMatch(/Notifikasi<\/span><span[^>]*>4</)
    expect(countUnread).toHaveBeenCalledWith('u1')
  })
  it('tanpa izin tidak menghitung lencana', async () => {
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    await shell()
    expect(countPending).not.toHaveBeenCalled()
  })
  it('tanpa sesi: halaman polos tanpa sidebar', async () => {
    getSession.mockResolvedValue(null)
    const html = await shell()
    expect(html).toContain('data-admin')
    expect(html).not.toContain('Menu pengurus')
  })
})

describe('AdminNav', () => {
  const groups = [
    { title: '', items: [{ href: '/admin', label: 'Beranda', icon: 'home' as const }] },
    { title: 'G', items: [{ href: '/admin/minggu', label: 'Minggu', icon: 'week' as const }] },
  ]
  it('menandai butir aktif (beranda hanya persis, lainnya juga anak rute)', () => {
    const html = renderToStaticMarkup(<AdminNav groups={groups} name="Rina" role="Admin Gereja" />)
    expect(html.match(/aria-current="page"/g)).toHaveLength(2) // daftar desktop + seluler
    expect(html).toMatch(
      /aria-current="page"[^>]*><svg[^>]*><path[^>]*><\/path><\/svg><span[^>]*>Minggu/,
    )
    expect(html).not.toMatch(
      /aria-current="page"[^>]*><svg[^>]*><path[^>]*><\/path><\/svg><span[^>]*>Beranda/,
    )
  })
})
