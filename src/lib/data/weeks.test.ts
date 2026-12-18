import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { weekContentSchema, weekStart } from '@/lib/weeks/content'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
const PUSAT = DEMO_BRANCHES[0].id
const draft = weekContentSchema.parse({
  services: [{ label: 'Raya', time: '09:30', theme: 'Baru', scriptureRef: '', preacher: '' }],
})

async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  return import('./weeks')
}
afterEach(() => vi.unstubAllEnvs())
beforeEach(() => vi.useRealTimers())

describe('weeks (mode mock)', () => {
  it('cabang utama = cabang pusat demo', async () => {
    expect(await (await load()).getPrimaryBranchId()).toBe(PUSAT)
  })

  it('minggu berjalan demo sudah terbit; minggu lain kosong', async () => {
    const w = await load()
    const now = weekStart(new Date())
    const published = await w.getPublishedWeek(PUSAT, now)
    expect(published?.content.services.length).toBeGreaterThan(0)
    expect(await w.getPublishedWeek(PUSAT, '2020-01-06')).toBeNull()
    expect(await w.getPublishedWeek(DEMO_BRANCHES[1].id, now)).toBeNull()
  })

  it('draf tidak tampil di publik sampai diterbitkan; terbit = snapshot', async () => {
    const w = await load()
    const start = '2031-01-06'
    await w.saveWeekDraft(PUSAT, start, draft)
    expect(await w.getPublishedWeek(PUSAT, start)).toBeNull()
    expect((await w.getWeekRecord(PUSAT, start))?.draft.services[0].theme).toBe('Baru')

    expect(await w.publishWeek(PUSAT, start)).toBe(true)
    const first = await w.getPublishedWeek(PUSAT, start)
    expect(first?.content.services[0].theme).toBe('Baru')

    // sunting draf setelah terbit tidak mengubah snapshot publik
    await w.saveWeekDraft(PUSAT, start, { ...draft, liturgicalName: 'Berubah' })
    expect((await w.getPublishedWeek(PUSAT, start))?.content.liturgicalName).toBe('')
    expect((await w.getWeekRecord(PUSAT, start))?.draft.liturgicalName).toBe('Berubah')
  })

  it('daftar minggu terbit: terbaru dulu, draf tak ikut, cabang lain kosong, batas jumlah', async () => {
    const w = await load()
    await w.saveWeekDraft(PUSAT, '2031-01-06', { ...draft, liturgicalName: 'Lama' })
    await w.publishWeek(PUSAT, '2031-01-06')
    await w.saveWeekDraft(PUSAT, '2031-01-13', draft)
    await w.saveWeekDraft(PUSAT, '2031-01-20', { ...draft, liturgicalName: 'Baru' })
    await w.publishWeek(PUSAT, '2031-01-20')
    const list = await w.listPublishedWeeks(PUSAT)
    expect(list.map((x) => x.startsOn)).toEqual(
      ['2031-01-20', '2031-01-06', weekStart(new Date())].sort().reverse(),
    )
    expect(list[0]).toMatchObject({ liturgicalName: 'Baru' })
    expect((await w.listPublishedWeeks(PUSAT, 1)).length).toBe(1)
    expect(await w.listPublishedWeeks(DEMO_BRANCHES[1].id)).toEqual([])
  })

  it('lagu terakhir dinyanyikan: hanya minggu terbit sebelum tanggal itu, 12 bulan terakhir', async () => {
    const w = await load()
    const song = (s: string[]) => ({ ...draft, services: [{ ...draft.services[0], songs: s }] })
    await w.saveWeekDraft(PUSAT, '2031-01-06', song(['Hosana', 'Malam Kudus']))
    await w.publishWeek(PUSAT, '2031-01-06')
    await w.saveWeekDraft(PUSAT, '2031-03-03', song([' hosana ']))
    await w.publishWeek(PUSAT, '2031-03-03')
    await w.saveWeekDraft(PUSAT, '2031-04-07', song(['Draf saja']))
    await w.saveWeekDraft(PUSAT, '2029-01-01', song(['Terlalu lama']))
    await w.publishWeek(PUSAT, '2029-01-01')
    const last = await w.lastSungSongs(PUSAT, '2031-03-10')
    expect(last.get('hosana')).toBe('2031-03-03')
    expect(last.get('malam kudus')).toBe('2031-01-06')
    expect(last.has('draf saja')).toBe(false)
    expect(last.has('terlalu lama')).toBe(false)
    expect((await w.lastSungSongs(PUSAT, '2031-03-03')).get('hosana')).toBe('2031-01-06')
  })

  it('menerbitkan minggu tanpa draf → false', async () => {
    expect(await (await load()).publishWeek(PUSAT, '2032-01-05')).toBe(false)
  })

  it('resetMockWeeks mengosongkan penyimpanan', async () => {
    const w = await load()
    await w.saveWeekDraft(PUSAT, '2033-01-04', draft)
    w.resetMockWeeks()
    // setelah reset, seed demo dibuat ulang dan data tes hilang
    expect(await w.getWeekRecord(PUSAT, '2033-01-04')).toBeNull()
  })
})
