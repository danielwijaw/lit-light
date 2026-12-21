import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DevotionalInput } from '@/lib/devotionals/schema'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  return import('./devotionals')
}
afterEach(() => vi.unstubAllEnvs())

const input = (o: Partial<DevotionalInput> = {}): DevotionalInput => ({
  title: 'Baru',
  publishOn: '2099-01-01',
  verseRef: '',
  verseQuote: '',
  verseAttribution: '',
  body: '',
  author: '',
  prayer: '',
  status: 'terbit',
  scope: 'branch',
  ...o,
})

describe('renungan (mode mock)', () => {
  it('buat, ubah, hapus; daftar pengurus terbaru dulu', async () => {
    const d = await load()
    const id = await d.createDevotional('b1', input())
    expect((await d.getDevotional(id))!.title).toBe('Baru')
    expect((await d.listDevotionals('b1'))[0].id).toBe(id)
    expect(await d.updateDevotional(id, input({ title: 'Ubah' }))).toBe(true)
    expect((await d.getDevotional(id))!.title).toBe('Ubah')
    expect(await d.deleteDevotional(id)).toBe(true)
    expect(await d.getDevotional(id)).toBeNull()
    expect(await d.updateDevotional(id, input())).toBe(false)
    expect(await d.deleteDevotional(id)).toBe(false)
  })

  it('publik: hanya terbit dan sudah tayang; terjadwal & draf tersembunyi; cabang lain tersembunyi', async () => {
    const d = await load()
    const draf = await d.createDevotional(null, input({ status: 'draf', publishOn: '2026-12-10' }))
    const depan = await d.createDevotional(null, input({ publishOn: '2026-12-25' }))
    const lain = await d.createDevotional('b2', input({ publishOn: '2026-12-11' }))
    const ok = await d.createDevotional('b1', input({ publishOn: '2026-12-12' }))
    const list = await d.listPublishedDevotionals('b1', '2026-12-17')
    const ids = list.map((x) => x.id)
    expect(ids).toContain(ok)
    for (const hidden of [draf, depan, lain]) expect(ids).not.toContain(hidden)
    expect(await d.getPublishedDevotional(ok, 'b1', '2026-12-17')).not.toBeNull()
    expect(await d.getPublishedDevotional(draf, 'b1', '2026-12-17')).toBeNull()
    expect(await d.getPublishedDevotional(depan, 'b1', '2026-12-17')).toBeNull()
    expect(await d.getPublishedDevotional(depan, 'b1', '2026-12-25')).not.toBeNull()
    expect(await d.getPublishedDevotional(lain, 'b1', '2026-12-17')).toBeNull()
    expect(
      await d.getPublishedDevotional('99999999-9999-4999-8999-999999999999', 'b1', '2026-12-17'),
    ).toBeNull()
    expect((await d.listPublishedDevotionals('b1', '2026-12-17', 1)).length).toBe(1)
  })
})

describe('foto renungan (mode mock)', () => {
  const img = {
    mediaId: '11111111-1111-4111-8111-111111111111',
    width: 800,
    height: 600,
    alt: 'Foto',
  }
  it('buat dengan foto; ubah: undefined membiarkan, objek mengganti, null menghapus', async () => {
    const d = await load()
    const id = await d.createDevotional('b1', input(), img)
    expect((await d.getDevotional(id))!.image).toEqual(img)
    expect((await d.createDevotional('b1', input()).then(d.getDevotional))!.image).toBeNull()
    await d.updateDevotional(id, input({ title: 'Ubah' }))
    expect((await d.getDevotional(id))!.image).toEqual(img)
    await d.updateDevotional(id, input(), { ...img, alt: 'Lain' })
    expect((await d.getDevotional(id))!.image!.alt).toBe('Lain')
    await d.updateDevotional(id, input(), null)
    expect((await d.getDevotional(id))!.image).toBeNull()
  })
})
