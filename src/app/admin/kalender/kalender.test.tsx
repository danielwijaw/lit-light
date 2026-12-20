import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const listEvents = vi.fn()
const createEvent = vi.fn()
const deleteEvent = vi.fn()
const getEventBranch = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const updateTag = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/events', () => ({
  listEvents: (...a: unknown[]) => listEvents(...a),
  createEvent: (...a: unknown[]) => createEvent(...a),
  deleteEvent: (...a: unknown[]) => deleteEvent(...a),
  getEventBranch: (...a: unknown[]) => getEventBranch(...a),
}))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/auth/authorize', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth/authorize')>()),
  authorize: (...a: unknown[]) => authorize(...a),
}))
vi.mock('next/cache', () => ({ updateTag: (t: string) => updateTag(t) }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { ForbiddenError } from '@/lib/auth/authorize'
import { jakartaDate } from '@/lib/weeks/content'
import { createEventAction, deleteEventAction } from './actions'
import KelolaKalender from './page'
import AcaraBaru from './baru/page'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const valid = {
  title: 'Natal',
  description: '',
  location: '',
  startsOn: '2026-12-24',
  startTime: '18:00',
  endTime: '',
  repeat: 'none',
  repeatUntil: '',
  scope: 'branch',
}
const render = async (q: Record<string, string> = {}) =>
  renderToStaticMarkup(await KelolaKalender({ searchParams: Promise.resolve(q) }))
const event = (o = {}) => ({
  id: ID,
  branchId: 'b1',
  title: 'Doa',
  description: '',
  location: '',
  startsOn: jakartaDate(new Date()),
  startTime: '19:00',
  endTime: null,
  repeat: 'weekly',
  repeatUntil: null,
  ...o,
})

beforeEach(() => {
  for (const m of [
    getSession,
    getGrants,
    listEvents,
    createEvent,
    deleteEvent,
    getEventBranch,
    authorize,
    recordAudit,
    updateTag,
  ])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
  listEvents.mockResolvedValue([])
  createEvent.mockResolvedValue(ID)
  authorize.mockResolvedValue({})
  deleteEvent.mockResolvedValue(true)
  getEventBranch.mockResolvedValue('b1')
})

describe('/admin/kalender', () => {
  it('tanpa sesi → masuk; tanpa izin → pesan', async () => {
    getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    expect(await render()).toContain('belum diizinkan')
    expect(listEvents).not.toHaveBeenCalled()
  })
  it('kosong; daftar acara satu baris per acara; Admin melihat opsi seluruh gereja', async () => {
    expect(await render()).toContain('Belum ada acara mendatang')
    listEvents.mockResolvedValue([
      event(),
      event({ id: 'w', branchId: null, title: 'Gereja', repeat: 'none' }),
    ])
    const html = await render({ ok: 'dibuat', galat: 'izin' })
    expect(html).toContain('Setiap minggu')
    expect(html).toContain('Seluruh gereja')
    expect(html.match(/Hapus acara/g)).toHaveLength(2)
    expect(html).toContain('href="/admin/kalender/baru"')
    expect(html).toContain('Acara ditambahkan')
    expect(html).toContain('belum diizinkan mengelola acara')
  })
  it('Sekretaris cabang: tanpa opsi seluruh gereja dan tanpa hapus acara seluruh gereja', async () => {
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    listEvents.mockResolvedValue([event({ branchId: null, title: 'Gereja' })])
    const html = await render({ ok: 'dihapus' })
    expect(html).not.toContain('Hapus acara')
    expect(html).toContain('Acara dihapus')
    expect(await render({ galat: 'x' })).toContain('Terjadi kesalahan')
  })
})

describe('createEventAction', () => {
  it('menyimpan acara cabang, membuang cache, mencatat audit', async () => {
    await expect(createEventAction(form(valid))).rejects.toThrow('ok=dibuat')
    expect(authorize).toHaveBeenCalledWith('schedule.manage', 'b1')
    expect(createEvent).toHaveBeenCalledWith(
      'b1',
      expect.objectContaining({ title: 'Natal', endTime: null }),
    )
    expect(updateTag).toHaveBeenCalledWith('calendar')
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'event.created', targetId: ID, branchId: 'b1' }),
    )
  })
  it('seluruh gereja memakai branchId null (otorisasi Admin)', async () => {
    await expect(createEventAction(form({ ...valid, scope: 'church' }))).rejects.toThrow(
      'ok=dibuat',
    )
    expect(authorize).toHaveBeenCalledWith('schedule.manage', null)
    expect(createEvent).toHaveBeenCalledWith(null, expect.anything())
  })
  it('tanpa sesi, isian salah, tanpa cabang, tanpa izin', async () => {
    getSession.mockResolvedValue(null)
    await expect(createEventAction(form(valid))).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    await expect(createEventAction(form({ ...valid, startTime: 'x' }))).rejects.toThrow(
      '/admin/kalender/baru?galat=isian',
    )
    getGrants.mockResolvedValue([])
    await expect(createEventAction(form(valid))).rejects.toThrow('galat=izin')
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    authorize.mockRejectedValue(new ForbiddenError('schedule.manage'))
    await expect(createEventAction(form({ ...valid, scope: 'church' }))).rejects.toThrow(
      'galat=izin',
    )
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(createEventAction(form(valid))).rejects.toThrow('DB mati')
    expect(createEvent).not.toHaveBeenCalled()
  })
})

describe('deleteEventAction', () => {
  it('menghapus setelah otorisasi terhadap cabang pemilik acara', async () => {
    getEventBranch.mockResolvedValue(null)
    await expect(deleteEventAction(form({ id: ID }))).rejects.toThrow('ok=dihapus')
    expect(authorize).toHaveBeenCalledWith('schedule.manage', null)
    expect(updateTag).toHaveBeenCalledWith('calendar')
    expect(recordAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'event.deleted' }))
  })
  it('tanpa sesi, id salah, acara tak ada, tanpa izin', async () => {
    getSession.mockResolvedValue(null)
    await expect(deleteEventAction(form({ id: ID }))).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    await expect(deleteEventAction(form({ id: 'x' }))).rejects.toThrow('galat=isian')
    getEventBranch.mockResolvedValue(undefined)
    await expect(deleteEventAction(form({ id: ID }))).rejects.toThrow('galat=isian')
    getEventBranch.mockResolvedValue('b1')
    authorize.mockRejectedValue(new ForbiddenError('schedule.manage'))
    await expect(deleteEventAction(form({ id: ID }))).rejects.toThrow('galat=izin')
    expect(deleteEvent).not.toHaveBeenCalled()
  })
})

describe('/admin/kalender/baru', () => {
  const fresh = async (q = {}) =>
    renderToStaticMarkup(await AcaraBaru({ searchParams: Promise.resolve(q) }))
  it('formulir; opsi seluruh gereja hanya Admin; tanpa izin; tanpa sesi', async () => {
    const html = await fresh({ galat: 'isian' })
    expect(html).toContain('Acara baru')
    expect(html).toContain('name="startsOn"')
    expect(html).toContain('value="church"')
    expect(html).toContain('Isian belum tepat')
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    expect(await fresh()).not.toContain('value="church"')
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    expect(await fresh()).toContain('belum diizinkan')
    getSession.mockResolvedValue(null)
    await expect(fresh()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})
