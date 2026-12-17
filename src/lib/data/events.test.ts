import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import type { EventInput } from '@/lib/calendar/events'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  return import('./events')
}
afterEach(() => vi.unstubAllEnvs())

const PUSAT = DEMO_BRANCHES[0].id
const TIMUR = DEMO_BRANCHES[1].id
const input: EventInput = {
  title: 'Natal',
  description: '',
  location: '',
  startsOn: '2026-12-24',
  startTime: '18:00',
  endTime: null,
  repeat: 'none',
  repeatUntil: null,
  scope: 'branch',
}

describe('events (mode mock)', () => {
  it('acara demo: seluruh gereja terlihat semua cabang, acara cabang hanya di cabangnya', async () => {
    const e = await load()
    expect((await e.listEvents(PUSAT)).map((x) => x.title)).toEqual([
      'Doa Tengah Minggu',
      'Bakti sosial akhir tahun',
    ])
    expect((await e.listEvents(TIMUR)).map((x) => x.title)).toEqual(['Doa Tengah Minggu'])
  })
  it('buat, cari cabang pemilik, hapus', async () => {
    const e = await load()
    const id = await e.createEvent(TIMUR, input)
    expect((await e.listEvents(TIMUR)).some((x) => x.id === id)).toBe(true)
    expect(await e.getEventBranch(id)).toBe(TIMUR)
    expect(await e.getEventBranch('00000000-0000-4000-8000-0000000000e1')).toBeNull()
    expect(await e.getEventBranch('tidak-ada')).toBeUndefined()
    expect(await e.deleteEvent(id)).toBe(true)
    expect(await e.deleteEvent(id)).toBe(false)
  })
  it('resetMockEvents membuat seed ulang', async () => {
    const e = await load()
    await e.createEvent(null, input)
    e.resetMockEvents()
    expect(await e.listEvents(PUSAT)).toHaveLength(2)
  })
})
