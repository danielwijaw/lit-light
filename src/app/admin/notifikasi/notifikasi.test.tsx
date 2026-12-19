import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  getSession: vi.fn(),
  listNotifications: vi.fn(),
  markRead: vi.fn(),
  markAllRead: vi.fn(),
  upsertStaffSubscription: vi.fn(),
  removeStaffSubscription: vi.fn(),
  pushConfig: vi.fn(),
  mock: false,
  revalidatePath: vi.fn(),
  support: true,
  ios: false,
  standalone: false,
}))
vi.mock('@/lib/auth/session', () => ({ getSession: () => h.getSession() }))
vi.mock('@/lib/data/staff-notifications', () => ({
  listNotifications: (...a: unknown[]) => h.listNotifications(...a),
  markRead: (...a: unknown[]) => h.markRead(...a),
  markAllRead: (...a: unknown[]) => h.markAllRead(...a),
  upsertStaffSubscription: (...a: unknown[]) => h.upsertStaffSubscription(...a),
  removeStaffSubscription: (...a: unknown[]) => h.removeStaffSubscription(...a),
}))
vi.mock('@/lib/push/send', () => ({ pushConfig: () => h.pushConfig() }))
vi.mock('@/lib/env', () => ({ getEnv: () => ({ USE_MOCK_DATA: h.mock }) }))
vi.mock('next/cache', () => ({ revalidatePath: (p: string) => h.revalidatePath(p) }))
vi.mock('next/navigation', () => ({
  redirect: (u: string) => {
    throw new Error(`REDIRECT:${u}`)
  },
}))
// useSyncExternalStore dipanggil berurutan: dukungan, iOS, mode mandiri.
vi.mock('react', async (orig) => {
  const actual = await orig<typeof import('react')>()
  let call = 0
  return {
    ...actual,
    useSyncExternalStore: () => [h.support, h.ios, h.standalone][call++ % 3],
  }
})

import NotifikasiPage from './page'
import { StaffPushToggle } from './StaffPushToggle'
import {
  markAllReadAction,
  markReadAction,
  removeStaffSubscriptionAction,
  saveStaffSubscriptionAction,
} from './actions'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const item = (over = {}) => ({
  id: ID,
  kind: 'pengajuan',
  title: 'Ada pengajuan layanan baru',
  body: 'Buka daftar pengajuan.',
  url: '/admin/pengajuan',
  createdAt: '2026-12-19T03:00:00.000Z',
  read: false,
  ...over,
})
const sub = {
  endpoint: 'https://fcm.googleapis.com/abc',
  keys: { p256dh: 'abc_-', auth: 'def_-' },
}

beforeEach(() => {
  for (const m of Object.values(h))
    if (typeof m === 'function') (m as ReturnType<typeof vi.fn>).mockReset()
  h.mock = false
  h.support = true
  h.ios = false
  h.standalone = false
  h.getSession.mockResolvedValue({ user: { id: 'u1' } })
  h.listNotifications.mockResolvedValue([item(), item({ id: 'x2', read: true, title: 'Lama' })])
  h.pushConfig.mockReturnValue({ publicKey: 'pub', privateKey: 'priv', subject: 'mailto:a@b.test' })
})

describe('halaman notifikasi', () => {
  const render = async () => renderToStaticMarkup(await NotifikasiPage())

  it('tanpa sesi → masuk', async () => {
    h.getSession.mockResolvedValue(null)
    await expect(NotifikasiPage()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
  it('menampilkan daftar milik akun ini; belum dibaca punya tombol dan penanda', async () => {
    const html = await render()
    expect(h.listNotifications).toHaveBeenCalledWith('u1')
    expect(html).toContain('Ada pengajuan layanan baru')
    expect(html).toContain('href="/admin/pengajuan"')
    expect(html).toContain('Belum dibaca')
    expect(html).toContain('Tandai semua sudah dibaca (1)')
    expect(html.match(/Tandai sudah dibaca/g)).toHaveLength(1)
    expect(html).toContain('Lama')
  })
  it('kosong → pesan; semua terbaca → tanpa tombol tandai semua', async () => {
    h.listNotifications.mockResolvedValue([])
    expect(await render()).toContain('Belum ada notifikasi')
    h.listNotifications.mockResolvedValue([item({ read: true })])
    expect(await render()).not.toContain('Tandai semua')
  })
  it('bagian push: aktif bila VAPID lengkap; keterangan bila belum; mode demo tak menawarkannya', async () => {
    expect(await render()).toContain('Aktifkan notifikasi di perangkat ini')
    h.pushConfig.mockReturnValue(null)
    expect(await render()).toContain('belum diaktifkan di instalasi ini')
    h.mock = true
    h.pushConfig.mockReturnValue({ publicKey: 'pub' })
    expect(await render()).toContain('belum diaktifkan di instalasi ini')
  })
})

describe('StaffPushToggle', () => {
  it('didukung → tombol aktifkan', () => {
    expect(renderToStaticMarkup(<StaffPushToggle publicKey="pub" />)).toContain(
      'Aktifkan notifikasi di perangkat ini',
    )
  })
  it('belum didukung peramban', () => {
    h.support = false
    expect(renderToStaticMarkup(<StaffPushToggle publicKey="pub" />)).toContain('belum mendukung')
  })
  it('iPhone di luar Layar Utama → panduan; sudah mandiri → tombol', () => {
    h.ios = true
    expect(renderToStaticMarkup(<StaffPushToggle publicKey="pub" />)).toContain('Layar Utama')
    h.standalone = true
    expect(renderToStaticMarkup(<StaffPushToggle publicKey="pub" />)).toContain('Aktifkan')
  })
})

describe('aksi notifikasi', () => {
  it('tanda baca hanya untuk akun yang masuk; id rusak diabaikan', async () => {
    h.getSession.mockResolvedValue(null)
    await markReadAction(form({ id: ID }))
    await markAllReadAction()
    expect(h.markRead).not.toHaveBeenCalled()
    expect(h.markAllRead).not.toHaveBeenCalled()

    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    await markReadAction(form({ id: 'bukan-uuid' }))
    expect(h.markRead).not.toHaveBeenCalled()
    await markReadAction(form({ id: ID }))
    expect(h.markRead).toHaveBeenCalledWith('u1', ID)
    await markAllReadAction()
    expect(h.markAllRead).toHaveBeenCalledWith('u1')
    expect(h.revalidatePath).toHaveBeenCalledWith('/admin/notifikasi')
  })

  it('langganan push: butuh sesi, memvalidasi endpoint, terikat akun', async () => {
    h.getSession.mockResolvedValue(null)
    expect(await saveStaffSubscriptionAction(sub)).toEqual({ ok: false, error: 'masuk' })
    expect(await removeStaffSubscriptionAction(sub.endpoint)).toEqual({ ok: false, error: 'masuk' })

    h.getSession.mockResolvedValue({ user: { id: 'u1' } })
    expect(
      await saveStaffSubscriptionAction({ ...sub, endpoint: 'https://jahat.example/x' }),
    ).toEqual({
      ok: false,
      error: 'isian',
    })
    expect(await saveStaffSubscriptionAction(null)).toEqual({ ok: false, error: 'isian' })
    expect(await saveStaffSubscriptionAction(sub)).toEqual({ ok: true })
    expect(h.upsertStaffSubscription).toHaveBeenCalledWith('u1', {
      endpoint: sub.endpoint,
      p256dh: 'abc_-',
      auth: 'def_-',
    })
  })

  it('melepas langganan milik sendiri; endpoint bukan teks atau terlalu panjang ditolak', async () => {
    expect(await removeStaffSubscriptionAction(42)).toEqual({ ok: false, error: 'isian' })
    expect(await removeStaffSubscriptionAction('x'.repeat(501))).toEqual({
      ok: false,
      error: 'isian',
    })
    expect(await removeStaffSubscriptionAction(sub.endpoint)).toEqual({ ok: true })
    expect(h.removeStaffSubscription).toHaveBeenCalledWith('u1', sub.endpoint)
  })
})
