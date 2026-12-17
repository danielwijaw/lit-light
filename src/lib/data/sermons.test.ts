import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SermonInput } from '@/lib/sermons/schema'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  return import('./sermons')
}
afterEach(() => vi.unstubAllEnvs())

const input = (o: Partial<SermonInput> = {}): SermonInput => ({
  title: 'Baru',
  preachedOn: '2026-12-20',
  preacher: '',
  verseRef: '',
  videoUrl: '',
  summary: '',
  status: 'terbit',
  ...o,
})

describe('khotbah (mode mock)', () => {
  it('buat, ubah, hapus', async () => {
    const d = await load()
    const { DEMO_BRANCHES } = await import('@/lib/mock/fixtures')
    const b = DEMO_BRANCHES[0].id
    const id = await d.createSermon(b, input())
    expect((await d.getSermon(id))!.title).toBe('Baru')
    expect((await d.listSermons(b))[0].id).toBe(id)
    expect(await d.updateSermon(id, input({ title: 'Ubah' }))).toBe(true)
    expect((await d.getSermon(id))!.title).toBe('Ubah')
    expect(await d.deleteSermon(id)).toBe(true)
    expect(await d.getSermon(id)).toBeNull()
    expect(await d.updateSermon(id, input())).toBe(false)
    expect(await d.deleteSermon(id)).toBe(false)
  })
  it('publik: hanya terbit di cabang itu, terbaru dulu; tanpa cabang → kosong', async () => {
    const d = await load()
    await d.createSermon('b1', input({ title: 'Lama', preachedOn: '2026-11-01' }))
    await d.createSermon('b1', input({ title: 'Baru', preachedOn: '2026-12-01' }))
    await d.createSermon('b1', input({ title: 'Draf', status: 'draf' }))
    await d.createSermon('b2', input({ title: 'Lain' }))
    expect((await d.listPublishedSermons('b1')).map((s) => s.title)).toEqual(['Baru', 'Lama'])
    expect((await d.listPublishedSermons('b1', 1)).length).toBe(1)
    expect(await d.listPublishedSermons(null)).toEqual([])
  })
})
