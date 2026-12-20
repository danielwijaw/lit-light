import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const query = vi.fn()
vi.mock('@/lib/db/client', () => ({ getPool: () => ({ query }) }))

const base = { BETTER_AUTH_SECRET: 'x'.repeat(32), NEXT_PUBLIC_APP_URL: 'http://localhost:3000' }
const BRANCH = '00000000-0000-4000-8000-0000000000b1'

async function load(mock: boolean) {
  vi.resetModules()
  const env = mock
    ? { USE_MOCK_DATA: 'true' }
    : { USE_MOCK_DATA: 'false', DATABASE_URL: 'postgresql://u:p@host.example/db' }
  for (const [k, v] of Object.entries({ ...base, ...env })) vi.stubEnv(k, v)
  return import('./audit')
}

beforeEach(() => query.mockReset())
afterEach(() => vi.unstubAllEnvs())

describe('validasi entri audit', () => {
  it('menolak format aksi yang salah, cabang bukan uuid, dan rincian bernuansa data pribadi', async () => {
    const { recordAudit } = await load(true)
    await expect(recordAudit({ actorUserId: 'u', action: 'LoginBerhasil' })).rejects.toThrow()
    await expect(
      recordAudit({ actorUserId: 'u', action: 'a.b', branchId: 'bukan-uuid' }),
    ).rejects.toThrow()
    await expect(
      recordAudit({ actorUserId: 'u', action: 'member.update', details: { email: 'a@b.c' } }),
    ).rejects.toThrow('data pribadi')
    await expect(
      recordAudit({ actorUserId: 'u', action: 'member.update', details: { nama_lengkap: 'x' } }),
    ).rejects.toThrow()
  })
})

describe('mode mock', () => {
  it('mencatat, terbaru dulu, dan membatasi jumlah yang dibaca', async () => {
    const { recordAudit, listAudit, countAudit, resetMockAudit } = await load(true)
    resetMockAudit()
    await recordAudit({ actorUserId: 'u1', action: 'auth.login' })
    await recordAudit({ actorUserId: null, action: 'auth.login_failed', branchId: BRANCH })
    const all = await listAudit(10)
    expect(all.map((a) => a.action)).toEqual(['auth.login_failed', 'auth.login'])
    expect(all[0]).toMatchObject({ actorUserId: null, branchId: BRANCH })
    expect(await listAudit(1)).toHaveLength(1)
    expect(await listAudit(-5)).toHaveLength(1) // batas bawah 1
    expect((await listAudit(10, 1)).map((a) => a.action)).toEqual(['auth.login'])
    expect(await countAudit()).toBe(2)
    expect(query).not.toHaveBeenCalled()
  })

  it('daftar dibatasi 200 entri', async () => {
    const { recordAudit, listAudit, resetMockAudit } = await load(true)
    resetMockAudit()
    for (let i = 0; i < 205; i++) await recordAudit({ actorUserId: 'u', action: 'a.b' })
    expect(await listAudit(1000)).toHaveLength(100) // batas baca 100
  })
})

describe('mode database', () => {
  it('menyisipkan dengan SQL berparameter dan rincian sebagai JSON', async () => {
    query.mockResolvedValue({ rows: [] })
    const { recordAudit } = await load(false)
    await recordAudit({
      actorUserId: 'u1',
      action: 'giving.update',
      targetType: 'channel',
      targetId: 'c1',
      branchId: BRANCH,
      details: { status: 'diajukan', jumlah: 2 },
    })
    const [sql, params] = query.mock.calls[0]
    expect(sql).toContain('INSERT INTO audit_log')
    expect(params).toEqual([
      'u1',
      'giving.update',
      'channel',
      'c1',
      BRANCH,
      '{"status":"diajukan","jumlah":2}',
    ])
  })

  it('membaca dan memetakan baris, termasuk nilai kosong', async () => {
    query.mockResolvedValue({
      rows: [
        {
          at: new Date('2026-12-16T10:00:00Z'),
          actor_user_id: null,
          action: 'auth.login_failed',
          target_type: null,
          target_id: null,
          branch_id: null,
        },
        {
          at: '2026-12-16T09:00:00Z',
          actor_user_id: 'u1',
          action: 'giving.update',
          target_type: 'channel',
          target_id: 'c1',
          branch_id: BRANCH,
        },
      ],
    })
    const { listAudit } = await load(false)
    const rows = await listAudit(5)
    expect(rows[0]).toEqual({
      at: '2026-12-16T10:00:00.000Z',
      actorUserId: null,
      action: 'auth.login_failed',
      targetType: null,
      targetId: null,
      branchId: null,
    })
    expect(rows[1]).toMatchObject({ actorUserId: 'u1', branchId: BRANCH, targetId: 'c1' })
    expect(query.mock.calls[0][1]).toEqual([5, 0])
  })

  it('menghitung dan membaca dengan offset di database', async () => {
    query.mockResolvedValueOnce({ rows: [{ n: 42 }] })
    query.mockResolvedValueOnce({ rows: [] })
    const { countAudit, listAudit } = await load(false)
    expect(await countAudit()).toBe(42)
    await listAudit(20, 40)
    expect(query.mock.calls[1][1]).toEqual([20, 40])
    query.mockResolvedValueOnce({ rows: [] })
    expect(await countAudit()).toBe(0)
  })
})
