import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const updateTag = vi.fn()
const data = {
  listAnnouncements: vi.fn(),
  getAnnouncement: vi.fn(),
  createAnnouncement: vi.fn(),
  updateAnnouncement: vi.fn(),
  deleteAnnouncement: vi.fn(),
}
vi.mock('next/cache', () => ({ updateTag: (...a: unknown[]) => updateTag(...a) }))
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
const notifyTopic = vi.fn()
vi.mock('@/lib/push/send', () => ({ notifyTopic: (...a: unknown[]) => notifyTopic(...a) }))
vi.mock('@/lib/data/announcements', () => ({
  listAnnouncements: (...a: unknown[]) => data.listAnnouncements(...a),
  getAnnouncement: (...a: unknown[]) => data.getAnnouncement(...a),
  createAnnouncement: (...a: unknown[]) => data.createAnnouncement(...a),
  updateAnnouncement: (...a: unknown[]) => data.updateAnnouncement(...a),
  deleteAnnouncement: (...a: unknown[]) => data.deleteAnnouncement(...a),
}))
vi.mock('@/lib/auth/authorize', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth/authorize')>()),
  authorize: (...a: unknown[]) => authorize(...a),
}))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
  notFound: () => {
    throw new Error('NOT_FOUND')
  },
}))

import { ForbiddenError } from '@/lib/auth/authorize'
import { deleteAnnouncementAction, saveAnnouncementAction } from './actions'
import SuntingPengumuman from './[id]/page'
import KelolaPengumuman from './page'
import BaruPengumuman from './baru/page'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const valid = (o: Record<string, string> = {}) =>
  form({
    title: 'Judul',
    kind: 'umum',
    body: '',
    startsOn: '2026-12-17',
    endsOn: '2026-12-24',
    status: 'terbit',
    scope: 'branch',
    ...o,
  })
const dev = (o = {}) => ({
  id: ID,
  branchId: 'b1',
  title: 'Judul',
  kind: 'umum',
  body: '',
  startsOn: '2026-12-17',
  endsOn: '2026-12-24',
  familyConsent: false,
  status: 'terbit',
  ...o,
})
const list = async (q = {}) =>
  renderToStaticMarkup(await KelolaPengumuman({ searchParams: Promise.resolve(q) }))
const fresh = async (q = {}) =>
  renderToStaticMarkup(await BaruPengumuman({ searchParams: Promise.resolve(q) }))
const edit = async (id = ID, q = {}) =>
  renderToStaticMarkup(
    await SuntingPengumuman({ params: Promise.resolve({ id }), searchParams: Promise.resolve(q) }),
  )

beforeEach(() => {
  for (const m of [
    getSession,
    getGrants,
    authorize,
    recordAudit,
    updateTag,
    ...Object.values(data),
  ])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
  authorize.mockResolvedValue({})
  data.listAnnouncements.mockResolvedValue([])
  notifyTopic.mockReset().mockResolvedValue({ status: 'sent', sent: 1, removed: 0, failed: 0 })
})

describe('saveAnnouncementAction', () => {
  it('baru: cabang sendiri → simpan → buang cache → audit tanpa isi', async () => {
    data.createAnnouncement.mockResolvedValue(ID)
    await expect(saveAnnouncementAction(valid())).rejects.toThrow(
      'REDIRECT:/admin/pengumuman?ok=dibuat',
    )
    expect(authorize).toHaveBeenCalledWith('announcement.write', 'b1')
    expect(data.createAnnouncement).toHaveBeenCalledWith(
      'b1',
      expect.objectContaining({ title: 'Judul' }),
    )
    expect(updateTag).toHaveBeenCalledWith('announcements')
    expect(recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'announcement.created',
      targetType: 'announcement',
      targetId: ID,
      branchId: 'b1',
      details: { status: 'terbit', kind: 'umum' },
    })
  })
  it('dukacita terbit tanpa izin keluarga ditolak dengan pesan khusus; dengan izin lolos', async () => {
    await expect(saveAnnouncementAction(valid({ kind: 'dukacita' }))).rejects.toThrow(
      '/admin/pengumuman/baru?galat=izin_keluarga',
    )
    expect(data.createAnnouncement).not.toHaveBeenCalled()
    data.createAnnouncement.mockResolvedValue(ID)
    await expect(
      saveAnnouncementAction(valid({ kind: 'dukacita', familyConsent: 'on' })),
    ).rejects.toThrow('ok=dibuat')
  })
  it('seluruh gereja memakai branchId null (hanya Admin Gereja lolos)', async () => {
    data.createAnnouncement.mockResolvedValue(ID)
    await expect(saveAnnouncementAction(valid({ scope: 'church' }))).rejects.toThrow('ok=dibuat')
    expect(authorize).toHaveBeenCalledWith('announcement.write', null)
    expect(data.createAnnouncement).toHaveBeenCalledWith(null, expect.anything())
    authorize.mockRejectedValue(new ForbiddenError('announcement.write'))
    await expect(saveAnnouncementAction(valid({ scope: 'church' }))).rejects.toThrow('galat=izin')
  })
  it('ubah: cakupan mengikuti data lama; renungan cabang lain ditolak', async () => {
    data.getAnnouncement.mockResolvedValue(dev())
    data.updateAnnouncement.mockResolvedValue(true)
    await expect(saveAnnouncementAction(valid({ id: ID, scope: 'church' }))).rejects.toThrow(
      'ok=diubah',
    )
    expect(authorize).toHaveBeenCalledWith('announcement.write', 'b1')
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'announcement.updated' }),
    )
    data.getAnnouncement.mockResolvedValue(dev({ branchId: 'b2' }))
    await expect(saveAnnouncementAction(valid({ id: ID }))).rejects.toThrow('galat=isian')
    data.getAnnouncement.mockResolvedValue(null)
    await expect(saveAnnouncementAction(valid({ id: ID }))).rejects.toThrow('galat=isian')
    data.getAnnouncement.mockResolvedValue(dev())
    data.updateAnnouncement.mockResolvedValue(false)
    await expect(saveAnnouncementAction(valid({ id: ID }))).rejects.toThrow('galat=isian')
  })
  it('isian tak sah, id tak sah, tanpa sesi, tanpa cabang', async () => {
    await expect(saveAnnouncementAction(valid({ title: '' }))).rejects.toThrow(
      '/admin/pengumuman/baru?galat=isian',
    )
    await expect(saveAnnouncementAction(valid({ id: 'x' }))).rejects.toThrow('galat=isian')
    expect(data.createAnnouncement).not.toHaveBeenCalled()
    getGrants.mockResolvedValue([])
    await expect(saveAnnouncementAction(valid())).rejects.toThrow('galat=izin')
    getSession.mockResolvedValue(null)
    await expect(saveAnnouncementAction(valid())).rejects.toThrow('REDIRECT:/admin/masuk')
    authorize.mockRejectedValue(new Error('DB mati'))
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    await expect(saveAnnouncementAction(valid())).rejects.toThrow('DB mati')
  })
})

describe('notifikasi opsional', () => {
  const today = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10)
  const active = { startsOn: today, endsOn: '2999-01-01', notify: 'on' }
  it('tanpa centang tidak mengirim', async () => {
    data.createAnnouncement.mockResolvedValue(ID)
    await expect(
      saveAnnouncementAction(valid({ startsOn: today, endsOn: '2999-01-01' })),
    ).rejects.toThrow('ok=dibuat')
    expect(notifyTopic).not.toHaveBeenCalled()
  })
  it('umum + terbit + sedang tampil → kirim topik pengumuman; hasil jadi pesan', async () => {
    data.createAnnouncement.mockResolvedValue(ID)
    await expect(saveAnnouncementAction(valid(active))).rejects.toThrow('ok=dibuat&push=sent')
    expect(notifyTopic).toHaveBeenCalledWith({
      branchId: 'b1',
      topic: 'pengumuman',
      ref: ID,
      payload: { title: 'Pengumuman', body: 'Judul', url: '/pengumuman', tag: 'pengumuman' },
    })
    notifyTopic.mockResolvedValue({ status: 'quiet' })
    await expect(saveAnnouncementAction(valid(active))).rejects.toThrow('push=quiet')
  })
  it('seluruh gereja → cabang utama; tanpa cabang utama → kosong', async () => {
    data.createAnnouncement.mockResolvedValue(ID)
    await expect(saveAnnouncementAction(valid({ ...active, scope: 'church' }))).rejects.toThrow(
      'push=sent',
    )
    expect(notifyTopic).toHaveBeenCalledWith(expect.objectContaining({ branchId: 'b1' }))
  })
  it('bukan umum, draf, belum mulai, atau sudah lewat → tidak dikirim', async () => {
    data.createAnnouncement.mockResolvedValue(ID)
    const variants: Record<string, string>[] = [
      { kind: 'sukacita', familyConsent: 'on' },
      { status: 'draf' },
      { startsOn: '2999-01-01', endsOn: '2999-01-02' },
      { startsOn: '2000-01-01', endsOn: '2000-01-02' },
    ]
    for (const o of variants)
      await expect(saveAnnouncementAction(valid({ ...active, ...o }))).rejects.toThrow('push=belum')
    expect(notifyTopic).not.toHaveBeenCalled()
  })
  it('halaman daftar menampilkan pesan hasil push', async () => {
    expect(await list({ push: 'quiet' })).toContain('jam tenang')
    expect(await list({ push: 'zzz' })).not.toContain('jam tenang')
  })
})

describe('deleteAnnouncementAction', () => {
  it('hapus → buang cache → audit; renungan asing/tak ada ditolak', async () => {
    data.getAnnouncement.mockResolvedValue(dev())
    data.deleteAnnouncement.mockResolvedValue(true)
    await expect(deleteAnnouncementAction(form({ id: ID }))).rejects.toThrow('ok=dihapus')
    expect(updateTag).toHaveBeenCalledWith('announcements')
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'announcement.deleted' }),
    )
    data.getAnnouncement.mockResolvedValue(dev({ branchId: 'b2' }))
    await expect(deleteAnnouncementAction(form({ id: ID }))).rejects.toThrow('galat=isian')
    await expect(deleteAnnouncementAction(form({ id: 'x' }))).rejects.toThrow('galat=isian')
    data.getAnnouncement.mockResolvedValue(dev())
    authorize.mockRejectedValue(new ForbiddenError('announcement.write'))
    await expect(deleteAnnouncementAction(form({ id: ID }))).rejects.toThrow('galat=izin')
    getSession.mockResolvedValue(null)
    await expect(deleteAnnouncementAction(form({ id: ID }))).rejects.toThrow(
      'REDIRECT:/admin/masuk',
    )
  })
})

describe('halaman admin pengumuman', () => {
  it('daftar: status, terjadwal, seluruh gereja; formulir baru; pesan', async () => {
    data.listAnnouncements.mockResolvedValue([
      dev({ id: 'a', title: 'Draf Satu', status: 'draf' }),
      dev({ id: 'b', title: 'Esok', startsOn: '2999-01-01', endsOn: '2999-01-02' }),
      dev({ id: 'c', title: 'Umum', branchId: null, startsOn: '2000-01-01', endsOn: '2000-01-02' }),
    ])
    const html = await list({ ok: 'dibuat', galat: 'izin' })
    expect(html).toContain('Draf Satu')
    expect(html).toContain('Terjadwal')
    expect(html).toContain('Sudah berakhir')
    expect(html).toContain('seluruh gereja')
    expect(html).toContain('href="/admin/pengumuman/a"')
    expect(html).toContain('Pengumuman disimpan.')
    expect(html).toContain('belum diizinkan')
    expect(html).toContain('href="/admin/pengumuman/baru"')
    data.listAnnouncements.mockResolvedValue([])
    expect(await list()).toContain('Belum ada pengumuman')
  })
  it('daftar: tanpa izin → pesan; tanpa sesi → masuk', async () => {
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await list()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(list()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
  it('sunting: formulir terisi + hapus; 404; tanpa izin', async () => {
    data.getAnnouncement.mockResolvedValue(dev({ title: 'Terisi' }))
    const html = await edit(ID, { galat: 'isian' })
    expect(html).toContain('value="Terisi"')
    expect(html).toContain('Hapus pengumuman')
    expect(html).toContain('Isian belum tepat')
    await expect(edit('x')).rejects.toThrow('NOT_FOUND')
    data.getAnnouncement.mockResolvedValue(dev({ branchId: 'b2' }))
    await expect(edit()).rejects.toThrow('NOT_FOUND')
    data.getAnnouncement.mockResolvedValue(dev())
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await edit()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(edit()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})

describe('halaman /baru pengumuman', () => {
  it('formulir kosong dalam kerangka admin, pesan galat, tanpa izin, tanpa sesi', async () => {
    const html = await fresh({ galat: 'izin' })
    expect(html).toContain('Pengumuman baru')
    expect(html).toContain('name="title"')
    expect(html).toContain('href="/admin/pengumuman"')
    expect(html).toContain('belum diizinkan')
    expect(html).not.toContain('Seluruh gereja</option>')
    getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    expect(await fresh()).toContain('Seluruh gereja</option>')
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await fresh()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(fresh()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})
