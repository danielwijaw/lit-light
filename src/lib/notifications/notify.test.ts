import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  listStaff: vi.fn(),
  createNotifications: vi.fn(),
  listStaffSubscriptions: vi.fn(),
  dropStaffSubscription: vi.fn(),
  pushConfig: vi.fn(),
  deliver: vi.fn(),
}))
vi.mock('@/lib/data/grants', () => ({ listStaff: () => h.listStaff() }))
vi.mock('@/lib/data/staff-notifications', () => ({
  createNotifications: (...a: unknown[]) => h.createNotifications(...a),
  listStaffSubscriptions: (...a: unknown[]) => h.listStaffSubscriptions(...a),
  dropStaffSubscription: (...a: unknown[]) => h.dropStaffSubscription(...a),
}))
vi.mock('@/lib/push/send', () => ({
  pushConfig: () => h.pushConfig(),
  deliver: (...a: unknown[]) => h.deliver(...a),
}))

import { NOTIFICATION_KINDS } from './kinds'
import { notifyStaff } from './notify'

const B1 = 'b1'
const staff = (userId: string, grants: object[], disabled = false) => ({ userId, grants, disabled })
const DAY = new Date('2026-12-19T03:00:00Z') // 10.00 WIB
const NIGHT = new Date('2026-12-19T15:00:00Z') // 22.00 WIB
const cfg = { publicKey: 'pub', privateKey: 'priv', subject: 'mailto:a@b.test' }

beforeEach(() => {
  for (const m of Object.values(h)) m.mockReset()
  h.listStaff.mockResolvedValue([
    staff('admin', [{ role: 'church_admin', branchId: null }]),
    staff('admin2', [{ role: 'church_admin', branchId: null }]),
    staff('sek', [{ role: 'secretary', branchId: B1 }]),
    staff('sek-lain', [{ role: 'secretary', branchId: 'b2' }]),
    staff('off', [{ role: 'church_admin', branchId: null }], true),
  ])
  h.pushConfig.mockReturnValue(null)
  h.listStaffSubscriptions.mockResolvedValue([])
  h.deliver.mockResolvedValue({ sent: 0, removed: 0, failed: 0 })
})

const created = () => h.createNotifications.mock.calls[0]![0] as { userId: string }[]

describe('notifyStaff', () => {
  it('penerima = akun aktif yang berizin di cabang itu; akun nonaktif dan cabang lain tidak', async () => {
    const r = await notifyStaff({ kind: 'pengajuan', branchId: B1, now: DAY })
    expect(
      created()
        .map((c) => c.userId)
        .sort(),
    ).toEqual(['admin', 'admin2', 'sek'])
    expect(r).toEqual({ recipients: 3, pushed: 0 })
  })

  it('pengaju dikecualikan dan hanya pemegang izin persetujuan yang menerima', async () => {
    await notifyStaff({ kind: 'usulan_rekening', branchId: B1, exceptUserId: 'admin', now: DAY })
    expect(created().map((c) => c.userId)).toEqual(['admin2']) // sekretaris tak punya giving.approve
  })

  it('isi berasal dari kode: jenis menentukan judul, isi, tautan; tak ada data lain', async () => {
    await notifyStaff({ kind: 'usulan_qris', branchId: B1, now: DAY })
    expect(h.createNotifications.mock.calls[0]![0][0]).toEqual({
      userId: 'admin',
      branchId: B1,
      kind: 'usulan_qris',
      title: NOTIFICATION_KINDS.usulan_qris.title,
      body: NOTIFICATION_KINDS.usulan_qris.body,
      url: '/admin/keuangan/publik',
    })
  })

  it('ke satu akun (reset sandi) walau tanpa izin; akun nonaktif tidak diberi', async () => {
    await notifyStaff({ kind: 'sandi_direset', branchId: null, toUserId: 'sek-lain', now: DAY })
    expect(created().map((c) => c.userId)).toEqual(['sek-lain'])
    h.createNotifications.mockClear()
    expect(await notifyStaff({ kind: 'sandi_direset', branchId: null, toUserId: 'off' })).toEqual({
      recipients: 0,
      pushed: 0,
    })
    expect(h.createNotifications).not.toHaveBeenCalled()
  })

  it('jenis tanpa izin dan tanpa tujuan tidak punya penerima', async () => {
    expect(await notifyStaff({ kind: 'sandi_direset', branchId: null })).toEqual({
      recipients: 0,
      pushed: 0,
    })
  })

  it('push dikirim ke perangkat penerima saja, dengan payload generik dan pembuang langganan mati', async () => {
    h.pushConfig.mockReturnValue(cfg)
    h.listStaffSubscriptions.mockResolvedValue([
      { endpoint: 'https://fcm.googleapis.com/x', p256dh: 'p', auth: 'a' },
    ])
    h.deliver.mockResolvedValue({ sent: 1, removed: 0, failed: 0 })
    const r = await notifyStaff({ kind: 'pengajuan', branchId: B1, now: DAY })
    expect(r).toEqual({ recipients: 3, pushed: 1 })
    expect(h.listStaffSubscriptions).toHaveBeenCalledWith(['admin', 'admin2', 'sek'])
    const [config, targets, payload, drop] = h.deliver.mock.calls[0]!
    expect(config).toBe(cfg)
    expect(targets).toHaveLength(1)
    expect(payload).toEqual({
      title: NOTIFICATION_KINDS.pengajuan.title,
      body: NOTIFICATION_KINDS.pengajuan.body,
      url: '/admin/pengajuan',
      tag: 'staff-pengajuan',
    })
    await drop('https://fcm.googleapis.com/mati')
    expect(h.dropStaffSubscription).toHaveBeenCalledWith('https://fcm.googleapis.com/mati')
  })

  it('jam tenang: daftar tetap dibuat, push tidak dikirim', async () => {
    h.pushConfig.mockReturnValue(cfg)
    const r = await notifyStaff({ kind: 'pengajuan', branchId: B1, now: NIGHT })
    expect(r).toEqual({ recipients: 3, pushed: 0 })
    expect(h.createNotifications).toHaveBeenCalled()
    expect(h.deliver).not.toHaveBeenCalled()
  })

  it('tanpa kunci VAPID: tidak ada push, daftar tetap dibuat', async () => {
    await notifyStaff({ kind: 'pengajuan', branchId: B1, now: DAY })
    expect(h.deliver).not.toHaveBeenCalled()
  })

  it('tidak pernah melempar galat (aksi utama tak boleh gagal karena notifikasi)', async () => {
    h.listStaff.mockRejectedValue(new Error('db mati'))
    expect(await notifyStaff({ kind: 'pengajuan', branchId: B1 })).toEqual({
      recipients: 0,
      pushed: 0,
    })
    h.listStaff.mockResolvedValue([staff('admin', [{ role: 'church_admin', branchId: null }])])
    h.createNotifications.mockRejectedValue(new Error('tulis gagal'))
    expect(await notifyStaff({ kind: 'pengajuan', branchId: B1 })).toEqual({
      recipients: 0,
      pushed: 0,
    })
  })

  it('tidak ada penerima → tidak menulis apa pun', async () => {
    h.listStaff.mockResolvedValue([])
    expect(await notifyStaff({ kind: 'pengajuan', branchId: B1 })).toEqual({
      recipients: 0,
      pushed: 0,
    })
    expect(h.createNotifications).not.toHaveBeenCalled()
  })
})

describe('NOTIFICATION_KINDS', () => {
  it('tautan selalu jalur di situs ini dan isi pendek tanpa tempat data pribadi', () => {
    for (const k of Object.values(NOTIFICATION_KINDS)) {
      expect(k.url).toMatch(/^\/[^/]/)
      expect(k.title.length).toBeLessThanOrEqual(120)
      expect(k.body.length).toBeLessThanOrEqual(200)
    }
  })
})

describe('belum_konfirmasi', () => {
  it('ke pemegang schedule.manage di cabang itu saja, tautan ke rekap', async () => {
    h.listStaff.mockResolvedValue([
      staff('sek', [{ role: 'secretary', branchId: B1 }]),
      staff('sek-lain', [{ role: 'secretary', branchId: 'b2' }]),
      staff('bendahara', [{ role: 'treasurer', branchId: B1 }]),
    ])
    await notifyStaff({ kind: 'belum_konfirmasi', branchId: B1, now: DAY })
    const rows = h.createNotifications.mock.calls[0]![0] as { userId: string; url: string }[]
    expect(rows.map((r) => r.userId)).toEqual(['sek'])
    expect(rows[0]!.url).toBe('/admin/penatalayanan/rekap')
  })
})
