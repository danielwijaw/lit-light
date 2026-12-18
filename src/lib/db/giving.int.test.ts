import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeQris } from '../../../tests/helpers/qris'
import { parseQris } from '@/lib/giving/qris'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const PUSAT = DEMO_BRANCHES[0].id
const LAIN = DEMO_BRANCHES[1].id
const bca = { bank: 'BCA', number: '1234567890', holder: 'Gereja', note: 'Persembahan' }
const totals = {
  masuk: 5,
  keluar: 2,
  masukByCategory: [{ name: 'A', total: 5 }],
  keluarByCategory: [],
}

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  for (const t of [
    'giving_proposals',
    'giving_channels',
    'giving_settings',
    'finance_public_summaries',
  ])
    await db.pool.query(`DELETE FROM ${t}`)
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

describe('rekening & ringkasan di Postgres sungguhan', () => {
  it('maker-checker: usulan belum berlaku, pengaju ditolak, penyetuju lain menerapkan atomik', async () => {
    const d = await import('@/lib/data/giving')
    expect(
      await d.createProposal(PUSAT, { action: 'add', channelId: null, input: bca }, 'tres'),
    ).toBe('ok')
    expect(await d.listChannels(PUSAT)).toEqual([])
    expect(await d.countPending(PUSAT)).toBe(1)
    const [p] = await d.listPending(PUSAT)
    expect(await d.decideProposal(PUSAT, p.id, 'setuju', 'tres')).toBe('self')
    expect(await d.decideProposal(LAIN, p.id, 'setuju', 'adm')).toBe('not_found')
    expect(await d.decideProposal(PUSAT, p.id, 'setuju', 'adm')).toBe('ok')
    expect(await d.decideProposal(PUSAT, p.id, 'setuju', 'adm')).toBe('not_found')
    const [c] = await d.listChannels(PUSAT)
    expect(c).toMatchObject(bca)
    expect(await d.lastChannelChange(PUSAT)).toBe(c.updatedAt)
    expect(await d.listChannels(LAIN)).toEqual([])
  })
  it('ganti, tolak, hapus', async () => {
    const d = await import('@/lib/data/giving')
    await d.createProposal(PUSAT, { action: 'add', channelId: null, input: bca }, 'tres')
    await d.decideProposal(PUSAT, (await d.listPending(PUSAT))[0].id, 'setuju', 'adm')
    const [c] = await d.listChannels(PUSAT)
    expect(
      await d.createProposal(
        PUSAT,
        { action: 'remove', channelId: '00000000-0000-4000-8000-000000000999', input: null },
        'tres',
      ),
    ).toBe('not_found')
    expect(
      await d.createProposal(LAIN, { action: 'remove', channelId: c.id, input: null }, 'tres'),
    ).toBe('not_found')
    await d.createProposal(
      PUSAT,
      { action: 'replace', channelId: c.id, input: { ...bca, number: '99999' } },
      'tres',
    )
    const [rep] = await d.listPending(PUSAT)
    expect(rep.current).toMatchObject({ number: '1234567890' })
    await d.decideProposal(PUSAT, rep.id, 'tolak', 'adm')
    expect((await d.listChannels(PUSAT))[0].number).toBe('1234567890')
    expect(await d.countPending(PUSAT)).toBe(0)
    await d.createProposal(
      PUSAT,
      { action: 'replace', channelId: c.id, input: { ...bca, number: '99999' } },
      'tres',
    )
    await d.decideProposal(PUSAT, (await d.listPending(PUSAT))[0].id, 'setuju', 'adm')
    expect((await d.listChannels(PUSAT))[0].number).toBe('99999')
    await d.createProposal(PUSAT, { action: 'remove', channelId: c.id, input: null }, 'tres')
    await d.decideProposal(PUSAT, (await d.listPending(PUSAT))[0].id, 'setuju', 'adm')
    expect(await d.listChannels(PUSAT)).toEqual([])
    expect(await d.lastChannelChange(PUSAT)).toBeNull()
  })
  it('visibilitas dan ringkasan terbit/ganti/tarik; basis data menolak nomor tidak sah', async () => {
    const d = await import('@/lib/data/giving')
    expect(await d.getVisibility(PUSAT)).toBe('publik')
    await d.setVisibility(PUSAT, 'tautan')
    await d.setVisibility(PUSAT, 'sembunyi')
    expect(await d.getVisibility(PUSAT)).toBe('sembunyi')
    expect(await d.getVisibility(LAIN)).toBe('publik')
    await d.publishSummary(PUSAT, '2027-01', totals, ['a'], 'u')
    await d.publishSummary(PUSAT, '2027-02', totals, [], 'u')
    await d.publishSummary(PUSAT, '2027-01', { ...totals, masuk: 9 }, ['b'], 'u')
    const l = await d.listSummaries(PUSAT)
    expect(l.map((s) => s.period)).toEqual(['2027-02', '2027-01'])
    expect(l[1]).toMatchObject({ stories: ['b'], totals: { masuk: 9 } })
    expect(await d.listSummaries(LAIN)).toEqual([])
    expect(l[1].photo).toBeNull()
    const photo = {
      mediaId: '11111111-1111-4111-8111-111111111111',
      width: 800,
      height: 600,
      alt: 'Atap',
    }
    await d.publishSummary(PUSAT, '2027-01', totals, ['b'], 'u', photo)
    expect((await d.listSummaries(PUSAT)).find((s) => s.period === '2027-01')?.photo).toEqual(photo)
    await d.publishSummary(PUSAT, '2027-01', totals, ['b'], 'u')
    expect((await d.listSummaries(PUSAT)).find((s) => s.period === '2027-01')?.photo).toBeNull()
    expect(await d.unpublishSummary(PUSAT, '2027-02')).toBe(true)
    expect(await d.unpublishSummary(PUSAT, '2027-02')).toBe(false)
    await expect(
      db.pool.query(
        `INSERT INTO giving_channels (branch_id, bank, number, holder) VALUES ($1, 'B', 'abc', 'X')`,
        [PUSAT],
      ),
    ).rejects.toThrow()
  })
  it('QRIS: usulan → persetujuan admin lain → terpasang; ganti, tolak, hapus; batas cabang; CHECK basis data', async () => {
    const d = await import('@/lib/data/giving')
    const r = parseQris(fakeQris())
    if (!r.ok) throw new Error('fixture')
    const r2 = parseQris(fakeQris({ merchant: 'GEREJA BARU' }))
    if (!r2.ok) throw new Error('fixture')
    expect(await d.proposeQris(PUSAT, null, 'tres')).toBe('no_qris')
    expect(await d.proposeQris(PUSAT, r.qris, 'tres')).toBe('ok')
    expect(await d.getQris(PUSAT)).toBeNull()
    expect(await d.countPending(PUSAT)).toBe(1)
    const [p] = await d.listPendingQris(PUSAT)
    expect(p.qris).toMatchObject({ merchant: 'GKI CONTOH', nmid: 'ID1234567890123' })
    expect(await d.decideQris(PUSAT, p.id, 'setuju', 'tres')).toBe('self')
    expect(await d.decideQris(LAIN, p.id, 'setuju', 'adm')).toBe('not_found')
    expect(await d.decideQris(PUSAT, p.id, 'setuju', 'adm')).toBe('ok')
    expect(await d.decideQris(PUSAT, p.id, 'setuju', 'adm')).toBe('not_found')
    expect(await d.getQris(PUSAT)).toMatchObject({ merchant: 'GKI CONTOH' })
    expect(await d.getQris(LAIN)).toBeNull()
    await d.proposeQris(PUSAT, r2.qris, 'tres')
    await d.decideQris(PUSAT, (await d.listPendingQris(PUSAT))[0].id, 'tolak', 'adm')
    expect((await d.getQris(PUSAT))?.merchant).toBe('GKI CONTOH')
    await d.proposeQris(PUSAT, r2.qris, 'tres')
    await d.decideQris(PUSAT, (await d.listPendingQris(PUSAT))[0].id, 'setuju', 'adm')
    expect((await d.getQris(PUSAT))?.merchant).toBe('GEREJA BARU')
    await d.proposeQris(PUSAT, null, 'tres')
    expect((await d.listPendingQris(PUSAT))[0].qris).toBeNull()
    await d.decideQris(PUSAT, (await d.listPendingQris(PUSAT))[0].id, 'setuju', 'adm')
    expect(await d.getQris(PUSAT)).toBeNull()
    await expect(
      db.pool.query(
        `INSERT INTO giving_qris (branch_id, payload, merchant) VALUES ($1, 'pendek', 'X')`,
        [PUSAT],
      ),
    ).rejects.toThrow()
  })
})
