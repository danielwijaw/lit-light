import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const notifyTopic = vi.fn()
vi.mock('@/lib/push/send', () => ({ notifyTopic: (...a: unknown[]) => notifyTopic(...a) }))
const notifyUnconfirmedRosters = vi.fn()
vi.mock('@/lib/notifications/unconfirmed', () => ({
  notifyUnconfirmedRosters: (...a: unknown[]) => notifyUnconfirmedRosters(...a),
}))
const sendRosterReminders = vi.fn()
vi.mock('@/lib/push/reminders', () => ({
  sendRosterReminders: (...a: unknown[]) => sendRosterReminders(...a),
}))

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  return import('./daily')
}
beforeEach(() => {
  sendRosterReminders.mockReset().mockResolvedValue(0)
  notifyUnconfirmedRosters.mockReset().mockResolvedValue(0)
  notifyTopic.mockReset().mockResolvedValue({ status: 'sent', sent: 2, removed: 0, failed: 0 })
})
afterEach(() => vi.unstubAllEnvs())

describe('runDaily', () => {
  it('hapus yang kedaluwarsa dan kirim renungan hari ini (demo tayang hari ini)', async () => {
    const { runDaily } = await load()
    const { DEMO_BRANCHES } = await import('@/lib/mock/fixtures')
    const guests = await import('@/lib/data/guests')
    const prayer = await import('@/lib/data/prayer')
    guests.resetMockGuests()
    prayer.resetMockPrayer()
    const old = new Date('2020-01-01T00:00:00Z')
    await guests.createGuest(
      DEMO_BRANCHES[0].id,
      { nickname: 'A', wa: '', companions: '', interests: [], consent: true },
      old,
    )
    await prayer.createPrayer(
      DEMO_BRANCHES[0].id,
      { body: 'x', name: null, wa: '', shareInBulletin: false, consent: true },
      old,
    )
    const r = await runDaily(new Date())
    expect(r).toEqual({
      guestsPurged: 1,
      prayerPurged: 1,
      requestsPurged: 0,
      notificationsPurged: 0,
      devotionalPush: 'sent',
      rosterReminders: 0,
      unconfirmedNotices: 0,
      media: { ran: true, restored: 0, marked: 0, deleted: 0 },
    })
    expect(sendRosterReminders).toHaveBeenCalledTimes(1)
    const { listAudit } = await import('@/lib/data/audit')
    const purged = (await listAudit(10)).find((a) => a.action === 'retention.purged')
    expect(purged).toMatchObject({ actorUserId: null })
    expect(notifyTopic).toHaveBeenCalledWith(
      expect.objectContaining({
        topic: 'renungan',
        ref: '00000000-0000-4000-8000-0000000000d1',
        payload: expect.objectContaining({
          title: 'Renungan hari ini',
          url: '/renungan/00000000-0000-4000-8000-0000000000d1',
        }),
      }),
    )
    expect(notifyTopic.mock.calls[0][0].payload.body).toContain('Mazmur 23:1')
  })
  it('tanpa renungan hari ini tidak mengirim', async () => {
    const { runDaily } = await load()
    const dev = await import('@/lib/data/devotionals')
    await dev.deleteDevotional('00000000-0000-4000-8000-0000000000d1')
    expect((await runDaily(new Date())).devotionalPush).toBe('none')
    expect(notifyTopic).not.toHaveBeenCalled()
  })
  it('renungan tanpa ayat memakai judul saja; tanpa cabang utama dilewati', async () => {
    const { runDaily } = await load()
    const dev = await import('@/lib/data/devotionals')
    await dev.updateDevotional('00000000-0000-4000-8000-0000000000d1', {
      title: 'Judul Saja',
      publishOn: new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10),
      verseRef: '',
      verseQuote: '',
      verseAttribution: '',
      body: '',
      author: '',
      prayer: '',
      status: 'terbit',
      scope: 'church',
    })
    await runDaily(new Date())
    expect(notifyTopic.mock.calls[0][0].payload.body).toBe('Judul Saja')
    vi.resetModules()
    vi.doMock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => null }))
    const { runDaily: noBranch } = await import('./daily')
    expect((await noBranch(new Date())).devotionalPush).toBe('none')
    vi.doUnmock('@/lib/data/weeks')
  })
  it('kebersihan media yang gagal tidak menggagalkan pekerjaan harian', async () => {
    vi.resetModules()
    vi.doMock('@/lib/media/sweep', () => ({
      runMediaSweep: async () => {
        throw new Error('gagal')
      },
    }))
    for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
    const { runDaily } = await import('./daily')
    expect((await runDaily(new Date())).media).toEqual({
      ran: false,
      restored: 0,
      marked: 0,
      deleted: 0,
    })
    vi.doUnmock('@/lib/media/sweep')
  })
})
