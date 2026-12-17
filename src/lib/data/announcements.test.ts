import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AnnouncementInput } from '@/lib/announcements/schema'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  return import('./announcements')
}
afterEach(() => vi.unstubAllEnvs())

const input = (o: Partial<AnnouncementInput> = {}): AnnouncementInput => ({
  kind: 'umum',
  title: 'Baru',
  body: '',
  startsOn: '2026-12-10',
  endsOn: '2026-12-20',
  status: 'terbit',
  familyConsent: false,
  scope: 'branch',
  ...o,
})
const T = '2026-12-17'

describe('pengumuman (mode mock)', () => {
  it('buat, ubah, hapus', async () => {
    const d = await load()
    const id = await d.createAnnouncement(
      'b1',
      input({ startsOn: '2999-01-01', endsOn: '2999-01-02' }),
    )
    expect((await d.getAnnouncement(id))!.title).toBe('Baru')
    expect((await d.listAnnouncements('b1'))[0].id).toBe(id)
    expect(await d.updateAnnouncement(id, input({ title: 'Ubah' }))).toBe(true)
    expect((await d.getAnnouncement(id))!.title).toBe('Ubah')
    expect(await d.deleteAnnouncement(id)).toBe(true)
    expect(await d.getAnnouncement(id)).toBeNull()
    expect(await d.updateAnnouncement(id, input())).toBe(false)
    expect(await d.deleteAnnouncement(id)).toBe(false)
  })
  it('publik: periode, status, cabang, dan izin keluarga disaring', async () => {
    const d = await load()
    const ids = {
      ok: await d.createAnnouncement('b1', input()),
      draf: await d.createAnnouncement('b1', input({ status: 'draf' })),
      lampau: await d.createAnnouncement(
        'b1',
        input({ startsOn: '2026-12-01', endsOn: '2026-12-16' }),
      ),
      depan: await d.createAnnouncement(
        'b1',
        input({ startsOn: '2026-12-18', endsOn: '2026-12-19' }),
      ),
      lain: await d.createAnnouncement('b2', input()),
      tanpaIzin: await d.createAnnouncement('b1', input({ kind: 'dukacita' })),
      berizin: await d.createAnnouncement('b1', input({ kind: 'sukacita', familyConsent: true })),
    }
    const got = (await d.listActiveAnnouncements('b1', T)).map((a) => a.id)
    expect(got).toContain(ids.ok)
    expect(got).toContain(ids.berizin)
    for (const k of ['draf', 'lampau', 'depan', 'lain', 'tanpaIzin'] as const)
      expect(got).not.toContain(ids[k])
    expect((await d.listActiveAnnouncements('b1', T, 1)).length).toBe(1)
  })
})
