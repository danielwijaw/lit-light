import { describe, expect, it } from 'vitest'
import { cronMatches, minutesBetween, selectJobs } from '../scripts/cron-runner'

const at = (iso: string) => new Date(iso)

describe('cronMatches', () => {
  it('jadwal harian vercel.json: 22.00 UTC', () => {
    expect(cronMatches('0 22 * * *', at('2026-12-20T22:00:00Z'))).toBe(true)
    expect(cronMatches('0 22 * * *', at('2026-12-20T22:01:00Z'))).toBe(false)
    expect(cronMatches('0 22 * * *', at('2026-12-20T21:00:00Z'))).toBe(false)
  })

  it('langkah */n pada tanggal (demo-reset tiap 3 hari)', () => {
    expect(cronMatches('0 20 */3 * *', at('2026-12-01T20:00:00Z'))).toBe(true)
    expect(cronMatches('0 20 */3 * *', at('2026-12-04T20:00:00Z'))).toBe(true)
    expect(cronMatches('0 20 */3 * *', at('2026-12-05T20:00:00Z'))).toBe(false)
  })

  it('daftar, rentang, dan hari dalam pekan', () => {
    expect(cronMatches('0,30 9-17 * * 1-5', at('2026-12-21T09:30:00Z'))).toBe(true) // Senin
    expect(cronMatches('0,30 9-17 * * 1-5', at('2026-12-20T09:30:00Z'))).toBe(false) // Minggu
    expect(cronMatches('5-10/2 * * * *', at('2026-12-21T09:07:00Z'))).toBe(true)
    expect(cronMatches('5-10/2 * * * *', at('2026-12-21T09:08:00Z'))).toBe(false)
    expect(cronMatches('5/20 * * * *', at('2026-12-21T09:45:00Z'))).toBe(true)
  })

  it('menolak ekspresi rusak', () => {
    expect(cronMatches('0 22 * *', at('2026-12-20T22:00:00Z'))).toBe(false)
    expect(cronMatches('*/0 * * * *', at('2026-12-20T22:00:00Z'))).toBe(false)
  })
})

describe('selectJobs', () => {
  const crons = [
    { path: '/api/cron/harian', schedule: '0 22 * * *' },
    { path: '/api/cron/demo-reset', schedule: '0 20 */3 * *' },
  ]
  it('melewatkan demo-reset kecuali DEMO_MODE', () => {
    expect(selectJobs(crons, false).map((c) => c.path)).toEqual(['/api/cron/harian'])
    expect(selectJobs(crons, true)).toHaveLength(2)
  })
})

describe('minutesBetween', () => {
  it('tidak melewatkan menit saat timer telat dan tidak mengulang menit yang sama', () => {
    expect(minutesBetween(10, 10)).toEqual([])
    expect(minutesBetween(10, 11)).toEqual([11])
    expect(minutesBetween(10, 13)).toEqual([11, 12, 13])
  })
  it('membatasi lompatan jam ke 1 hari', () => {
    expect(minutesBetween(0, 100_000)).toHaveLength(1440)
  })
})
