import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const listOpenPrayer = vi.fn()
const setPrayerStatus = vi.fn()
const deletePrayer = vi.fn()
const setBulletinText = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/prayer', () => ({
  listOpenPrayer: (...a: unknown[]) => listOpenPrayer(...a),
  setPrayerStatus: (...a: unknown[]) => setPrayerStatus(...a),
  deletePrayer: (...a: unknown[]) => deletePrayer(...a),
  setBulletinText: (...a: unknown[]) => setBulletinText(...a),
}))
vi.mock('@/lib/auth/authorize', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth/authorize')>()),
  authorize: (...a: unknown[]) => authorize(...a),
}))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { ForbiddenError } from '@/lib/auth/authorize'
import { deletePrayerAction, setBulletinTextAction, setPrayerStatusAction } from './actions'
import AntreanDoa from './page'

const ID = '11111111-1111-4111-8111-111111111111'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const render = async (q: Record<string, string> = {}) =>
  renderToStaticMarkup(await AntreanDoa({ searchParams: Promise.resolve(q) }))
const item = (o = {}) => ({
  id: ID,
  body: 'Doakan ibu saya',
  name: null,
  wa: '',
  shareInBulletin: false,
  status: 'baru',
  createdAt: new Date().toISOString(),
  ...o,
})

beforeEach(() => {
  for (const m of [
    getSession,
    getGrants,
    listOpenPrayer,
    setPrayerStatus,
    deletePrayer,
    setBulletinText,
    authorize,
    recordAudit,
  ])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
  listOpenPrayer.mockResolvedValue([])
  authorize.mockResolvedValue({})
  setPrayerStatus.mockResolvedValue(true)
  deletePrayer.mockResolvedValue(true)
  setBulletinText.mockResolvedValue(true)
})

describe('setPrayerStatusAction', () => {
  it('izin prayer.read → ubah → audit hanya id + status', async () => {
    await expect(setPrayerStatusAction(form({ id: ID, status: 'didoakan' }))).rejects.toThrow(
      'REDIRECT:/admin/doa',
    )
    expect(authorize).toHaveBeenCalledWith('prayer.read', 'b1')
    expect(setPrayerStatus).toHaveBeenCalledWith('b1', ID, 'didoakan')
    expect(recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'prayer.status_changed',
      targetType: 'prayer_request',
      targetId: ID,
      branchId: 'b1',
      details: { status: 'didoakan' },
    })
  })
  it('tolak: tanpa sesi, tanpa cabang, tanpa izin, galat lain, isian tak sah, tak ditemukan', async () => {
    getSession.mockResolvedValue(null)
    await expect(setPrayerStatusAction(form({ id: ID, status: 'baru' }))).rejects.toThrow(
      'REDIRECT:/admin/masuk',
    )
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    getGrants.mockResolvedValue([])
    await expect(setPrayerStatusAction(form({ id: ID, status: 'baru' }))).rejects.toThrow(
      'galat=izin',
    )
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    authorize.mockRejectedValue(new ForbiddenError('prayer.read'))
    await expect(setPrayerStatusAction(form({ id: ID, status: 'baru' }))).rejects.toThrow(
      'galat=izin',
    )
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(setPrayerStatusAction(form({ id: ID, status: 'baru' }))).rejects.toThrow('DB mati')
    authorize.mockResolvedValue({})
    await expect(setPrayerStatusAction(form({ id: 'x', status: 'baru' }))).rejects.toThrow(
      'galat=isian',
    )
    await expect(setPrayerStatusAction(form({ id: ID, status: 'lain' }))).rejects.toThrow(
      'galat=isian',
    )
    setPrayerStatus.mockResolvedValue(false)
    await expect(setPrayerStatusAction(form({ id: ID, status: 'baru' }))).rejects.toThrow(
      'galat=isian',
    )
    expect(recordAudit).not.toHaveBeenCalled()
  })
})

describe('deletePrayerAction', () => {
  it('hapus → audit tanpa isi; id tak sah/tak ditemukan ditolak', async () => {
    await expect(deletePrayerAction(form({ id: ID }))).rejects.toThrow('REDIRECT:/admin/doa')
    expect(deletePrayer).toHaveBeenCalledWith('b1', ID)
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'prayer.deleted', details: {} }),
    )
    await expect(deletePrayerAction(form({ id: 'x' }))).rejects.toThrow('galat=isian')
    deletePrayer.mockResolvedValue(false)
    await expect(deletePrayerAction(form({ id: ID }))).rejects.toThrow('galat=isian')
  })
})

describe('halaman antrean doa', () => {
  it('kosong; daftar dengan nama/anonim, WA, izin warta, tombol status', async () => {
    expect(await render()).toContain('Belum ada permohonan')
    listOpenPrayer.mockResolvedValue([
      item({ name: 'Ani', wa: '6281234567890', shareInBulletin: true }),
      item({ id: '22222222-2222-4222-8222-222222222222', status: 'didoakan' }),
    ])
    const html = await render({ galat: 'isian' })
    expect(html).toContain('Doakan ibu saya')
    expect(html).toContain('Ani')
    expect(html).toContain('Tanpa nama')
    expect(html).toContain('boleh masuk pokok doa warta')
    expect(html).toContain('https://wa.me/6281234567890')
    expect(html).toContain('Tandai: Sudah didoakan')
    expect(html).toContain('Hapus sekarang')
    expect(html).toContain('Perubahan tidak dapat diproses.')
  })
  it('Sekretaris tidak boleh membaca; tanpa sesi → masuk', async () => {
    getGrants.mockResolvedValue([{ role: 'secretary', branchId: 'b1' }])
    const html = await render()
    expect(html).toContain('belum diizinkan')
    expect(listOpenPrayer).not.toHaveBeenCalled()
    getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
  })
})

describe('setBulletinTextAction', () => {
  it('simpan teks pokok doa → audit hanya penanda terisi, tanpa isi', async () => {
    await expect(
      setBulletinTextAction(form({ id: ID, text: 'Kesembuhan seorang jemaat' })),
    ).rejects.toThrow('REDIRECT:/admin/doa')
    expect(setBulletinText).toHaveBeenCalledWith('b1', ID, 'Kesembuhan seorang jemaat')
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'prayer.bulletin_text_set', details: { filled: true } }),
    )
    await expect(setBulletinTextAction(form({ id: ID, text: '' }))).rejects.toThrow(
      'REDIRECT:/admin/doa',
    )
    expect(setBulletinText).toHaveBeenLastCalledWith('b1', ID, null)
    expect(recordAudit).toHaveBeenLastCalledWith(
      expect.objectContaining({ details: { filled: false } }),
    )
  })
  it('menolak: id/teks tak sah (nomor), tak berizin warta', async () => {
    await expect(setBulletinTextAction(form({ id: 'x', text: 'a' }))).rejects.toThrow('galat=teks')
    await expect(
      setBulletinTextAction(form({ id: ID, text: 'telp 081234567890' })),
    ).rejects.toThrow('galat=teks')
    setBulletinText.mockResolvedValue(false)
    await expect(setBulletinTextAction(form({ id: ID, text: 'ok' }))).rejects.toThrow('galat=isian')
    expect(recordAudit).not.toHaveBeenCalled()
  })
  it('halaman: kolom teks hanya untuk yang berizin warta; pesan galat teks', async () => {
    listOpenPrayer.mockResolvedValue([
      item({ shareInBulletin: true, bulletinText: 'Pokok X' }),
      item({ id: '22222222-2222-4222-8222-222222222222' }),
    ])
    const html = await render({ galat: 'teks' })
    expect(html).toContain('Simpan untuk warta')
    expect(html.match(/Simpan untuk warta/g)).toHaveLength(1)
    expect(html).toContain('value="Pokok X"')
    expect(html).toContain('maks. 160')
  })
})
