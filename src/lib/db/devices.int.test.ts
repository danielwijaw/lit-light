import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { memberFromForm } from '@/lib/members/schema'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const PUSAT = DEMO_BRANCHES[0].id
const NOW = new Date('2026-12-17T00:00:00Z')
const DAY = 86_400_000
let member = ''

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  for (const t of ['ministry_roles', 'churches']) await db.pool.query(`DELETE FROM ${t}`)
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
  const members = await import('@/lib/data/members')
  const fd = new FormData()
  fd.set('fullName', 'Budi Uji')
  const r = memberFromForm(fd)
  if (!r.success) throw new Error('tidak sah')
  const c = await members.createMember(PUSAT, r.data)
  if (!c.ok) throw new Error('gagal')
  member = c.id
})

const connect = async (d: typeof import('@/lib/data/devices')) =>
  (await d.redeemLink((await d.createLink(PUSAT, member, 'u1', NOW)).token, NOW))!

describe('perangkat jemaat di Postgres sungguhan', () => {
  it('tautan sekali pakai & kedaluwarsa; hanya hash yang tersimpan; tautan baru membatalkan yang lama', async () => {
    const d = await import('@/lib/data/devices')
    const a = await d.createLink(PUSAT, member, 'u1', NOW)
    const stored = await db.pool.query('SELECT token_hash FROM device_links')
    expect(stored.rows).toHaveLength(1)
    expect(String(stored.rows[0].token_hash)).not.toContain(a.token)
    const b = await d.createLink(PUSAT, member, 'u1', NOW)
    expect(await d.peekLink(a.token, NOW)).toBe(false)
    expect(await d.peekLink(b.token, NOW)).toBe(true)
    expect(await d.redeemLink(b.token, new Date(NOW.getTime() + 8 * DAY))).toBeNull()
    const tok = await d.redeemLink(b.token, NOW)
    expect(tok).toBeTruthy()
    expect(await d.redeemLink(b.token, NOW)).toBeNull()
    expect(await d.getDevice(tok!)).toMatchObject({ memberId: member, branchId: PUSAT })
    const dev = await db.pool.query('SELECT token_hash FROM devices')
    expect(String(dev.rows[0].token_hash)).not.toContain(tok!)
  })
  it('pemakaian serentak: hanya satu yang berhasil', async () => {
    const d = await import('@/lib/data/devices')
    const l = await d.createLink(PUSAT, member, 'u1', NOW)
    const r = await Promise.all([d.redeemLink(l.token, NOW), d.redeemLink(l.token, NOW)])
    expect(r.filter(Boolean)).toHaveLength(1)
  })
  it('cabut perangkat, putus sendiri, cabut akses; jemaat dihapus → perangkat & tanggal hilang', async () => {
    const d = await import('@/lib/data/devices')
    const t1 = await connect(d)
    const [dev] = await d.listDevices(member)
    expect(await d.revokeDevice(PUSAT, member, dev.id)).toBe(true)
    expect(await d.revokeDevice(PUSAT, member, dev.id)).toBe(false)
    expect(await d.getDevice(t1)).toBeNull()
    const t2 = await connect(d)
    await d.revokeSelf((await d.getDevice(t2))!.id)
    expect(await d.getDevice(t2)).toBeNull()
    const t3 = await connect(d)
    const pending = await d.createLink(PUSAT, member, 'u1', NOW)
    await d.addBlockout(member, '2026-12-20')
    await d.revokeAccess(member, DEMO_BRANCHES[1].id)
    expect(await d.getDevice(t3)).not.toBeNull()
    await d.revokeAccess(member, PUSAT)
    expect(await d.getDevice(t3)).toBeNull()
    expect(await d.peekLink(pending.token, NOW)).toBe(false)
    expect(await d.listBlockouts(member, '2026-01-01')).toHaveLength(1)
    await d.revokeAccess(member, null)
    expect(await d.listBlockouts(member, '2026-01-01')).toEqual([])
    const t4 = await connect(d)
    await db.pool.query('DELETE FROM members WHERE id = $1', [member])
    expect(await d.getDevice(t4)).toBeNull()
  })
  it('tanggal berhalangan', async () => {
    const d = await import('@/lib/data/devices')
    expect(await d.addBlockout(member, '2026-12-27')).toBe(true)
    expect(await d.addBlockout(member, '2026-12-27')).toBe(false)
    await d.addBlockout(member, '2026-12-20')
    expect(await d.listBlockouts(member, '2026-12-01')).toEqual(['2026-12-20', '2026-12-27'])
    expect(await d.listBlockouts(member, '2026-12-21')).toEqual(['2026-12-27'])
    expect([...(await d.blockedOn([member], '2026-12-20'))]).toEqual([member])
    expect((await d.blockedOn([], '2026-12-20')).size).toBe(0)
    expect(await d.removeBlockout(member, '2026-12-20')).toBe(true)
    expect(await d.removeBlockout(member, '2026-12-20')).toBe(false)
  })
  it('arsip/anonimkan jemaat mencabut perangkatnya', async () => {
    const d = await import('@/lib/data/devices')
    const m = await import('@/lib/data/members')
    const t1 = await connect(d)
    expect(await m.archiveMember(PUSAT, member, { on: '2026-12-01', reason: 'pindah' })).toBe('ok')
    expect(await d.getDevice(t1)).toBeNull()
    await m.restoreMember(PUSAT, member)
    const t2 = await connect(d)
    await d.addBlockout(member, '2026-12-20')
    expect(await m.anonymizeMember(PUSAT, member)).toBe('ok')
    expect(await d.getDevice(t2)).toBeNull()
    expect(await d.listBlockouts(member, '2026-01-01')).toEqual([])
  })
  it('jadwal pribadi: daftar mulai hari ini; menjawab hanya milik sendiri, belum lewat, belum ditukar', async () => {
    const d = await import('@/lib/data/ministry')
    const other = (await db.pool.query('SELECT id FROM members WHERE id <> $1 LIMIT 1', [member]))
      .rows[0]?.id as string | undefined
    await d.createRole(PUSAT, { name: 'Singer', headcount: 3 })
    const [r] = await d.listRoles(PUSAT)
    await d.addToPool(PUSAT, r.id, member)
    await d.assign(PUSAT, r.id, member, '2026-12-13')
    await d.assign(PUSAT, r.id, member, '2026-12-20')
    const mine = await d.listMemberAssignments(member, '2026-12-17')
    expect(mine).toEqual([
      expect.objectContaining({ roleName: 'Singer', serviceDate: '2026-12-20', status: 'pending' }),
    ])
    const [a] = mine
    if (other) expect(await d.respondAssignment(other, a.id, 'accepted', '2026-12-17')).toBe(false)
    expect(await d.respondAssignment(member, a.id, 'accepted', '2026-12-21')).toBe(false)
    expect(await d.respondAssignment(member, a.id, 'accepted', '2026-12-17')).toBe(true)
    expect((await d.listMemberAssignments(member, '2026-12-17'))[0].status).toBe('accepted')
    await db.pool.query(`UPDATE ministry_assignments SET status = 'swapped' WHERE id = $1`, [a.id])
    expect(await d.respondAssignment(member, a.id, 'declined', '2026-12-17')).toBe(false)
  })
  it('rentang: jadwal, terakhir bertugas, berhalangan; susun bulan penuh di basis data', async () => {
    const d = await import('@/lib/data/devices')
    const m = await import('@/lib/data/ministry')
    const { generateRoster } = await import('@/lib/ministry/generate')
    await m.createRole(PUSAT, { name: 'Singer', headcount: 1 })
    const [r] = await m.listRoles(PUSAT)
    await m.addToPool(PUSAT, r.id, member)
    await m.assign(PUSAT, r.id, member, '2026-11-29')
    await m.assign(PUSAT, r.id, member, '2026-12-27')
    await d.addBlockout(member, '2026-12-20')
    await d.addBlockout(member, '2027-01-03')
    expect(
      (await m.listAssignmentsRange(PUSAT, '2026-12-01', '2026-12-31')).map((a) => a.serviceDate),
    ).toEqual(['2026-12-27'])
    expect(await m.lastServedBefore(PUSAT, '2026-12-01')).toEqual({ [member]: '2026-11-29' })
    expect(await d.blockedInRange([member], '2026-12-01', '2026-12-31')).toEqual({
      '2026-12-20': [member],
    })
    const res = generateRoster({
      dates: ['2026-12-06', '2026-12-13', '2026-12-20', '2026-12-27'],
      roles: await m.listRoles(PUSAT),
      pool: await m.listPool(PUSAT),
      existing: await m.listAssignmentsRange(PUSAT, '2026-12-01', '2026-12-31'),
      blocked: await d.blockedInRange([member], '2026-12-01', '2026-12-31'),
      lastServed: await m.lastServedBefore(PUSAT, '2026-12-01'),
      maxPerMonth: 3,
    })
    for (const p of res.picks)
      expect(await m.assign(PUSAT, p.roleId, p.memberId, p.serviceDate)).toBe('ok')
    expect(
      (await m.listAssignmentsRange(PUSAT, '2026-12-01', '2026-12-31')).map((a) => a.serviceDate),
    ).toEqual(['2026-12-06', '2026-12-13', '2026-12-27'])
    expect(res.unfilled).toEqual([{ roleId: r.id, serviceDate: '2026-12-20', missing: 1 }])
  })
  it('tukar petugas: satu permintaan terbuka, ganti atomik, riwayat tetap, kuota tidak terpakai yang ditukar', async () => {
    const m = await import('@/lib/data/ministry')
    const members = await import('@/lib/data/members')
    const fd = new FormData()
    fd.set('fullName', 'Ani Uji')
    const parsed = memberFromForm(fd)
    if (!parsed.success) throw new Error('tidak sah')
    const c = await members.createMember(PUSAT, parsed.data)
    if (!c.ok) throw new Error('gagal')
    const other = c.id
    await m.createRole(PUSAT, { name: 'Singer', headcount: 1 })
    const [r] = await m.listRoles(PUSAT)
    await m.addToPool(PUSAT, r.id, member)
    await m.addToPool(PUSAT, r.id, other)
    await m.assign(PUSAT, r.id, member, '2026-12-20')
    const [a] = await m.listMemberAssignments(member, '2026-12-17')
    expect(await m.requestSwap(other, a.id, '2026-12-17')).toBe(false)
    expect(await m.requestSwap(member, a.id, '2026-12-17')).toBe(true)
    expect(await m.requestSwap(member, a.id, '2026-12-17')).toBe(true)
    expect((await db.pool.query('SELECT 1 FROM ministry_swaps')).rows).toHaveLength(1)
    expect((await m.listMemberAssignments(member, '2026-12-17'))[0].swapRequested).toBe(true)
    const [sw] = await m.listOpenSwaps(PUSAT)
    expect(sw.assignmentId).toBe(a.id)
    expect(await m.listOpenSwaps(DEMO_BRANCHES[1].id)).toEqual([])
    expect(await m.rejectSwap(DEMO_BRANCHES[1].id, sw.id)).toBe(false)
    expect(await m.rejectSwap(PUSAT, sw.id)).toBe(true)
    await m.requestSwap(member, a.id, '2026-12-17')
    expect(await m.replaceAssignment(DEMO_BRANCHES[1].id, a.id, other)).toBe('not_found')
    expect(await m.replaceAssignment(PUSAT, a.id, member)).toBe('already')
    expect(await m.replaceAssignment(PUSAT, a.id, '00000000-0000-4000-8000-00000000dead')).toBe(
      'not_in_pool',
    )
    expect(await m.replaceAssignment(PUSAT, a.id, other)).toBe('ok')
    expect(await m.replaceAssignment(PUSAT, a.id, other)).toBe('not_found')
    expect(await m.listOpenSwaps(PUSAT)).toEqual([])
    const day = await m.listAssignments(PUSAT, '2026-12-20')
    expect(day.map((x) => [x.memberId, x.status]).sort()).toEqual(
      [
        [member, 'swapped'],
        [other, 'pending'],
      ].sort(),
    )
    expect((await db.pool.query(`SELECT status FROM ministry_swaps`)).rows[0].status).toBe(
      'rejected',
    )
    expect(await m.assign(PUSAT, r.id, member, '2026-12-27')).toBe('ok')
    expect(await m.respondAssignment(member, a.id, 'accepted', '2026-12-17')).toBe(false)
    expect(await m.requestSwap(member, a.id, '2026-12-17')).toBe(false)
    expect((await m.listReminderTargets('2026-12-20')).map((x) => x.memberId)).toEqual([other])
    expect(await m.listReminderTargets('2026-12-27')).toEqual([
      expect.objectContaining({ memberId: member, roleName: 'Singer' }),
    ])
    // belum konfirmasi: yang menggantikan (pending) dihitung; yang ditukar tidak; tanggal lain terpisah
    expect(await m.listUnconfirmedByBranch('2026-12-20')).toEqual([{ branchId: PUSAT, count: 1 }])
    expect(await m.listUnconfirmedByBranch('2026-12-27')).toEqual([{ branchId: PUSAT, count: 1 }])
    expect(await m.listUnconfirmedByBranch('2026-12-13')).toEqual([])
  })
  it('push perangkat: satu per perangkat, endpoint pindah, dibuang saat dicabut/jemaat dihapus', async () => {
    const d = await import('@/lib/data/devices')
    const sub = (n: number) => ({
      endpoint: `https://fcm.googleapis.com/fcm/send/${n}`,
      p256dh: 'p',
      auth: 'a',
    })
    const t1 = await connect(d)
    const dev1 = (await d.getDevice(t1))!
    expect(await d.hasDevicePush(dev1.id)).toBe(false)
    await d.saveDevicePush(dev1.id, sub(1))
    await d.saveDevicePush(dev1.id, sub(2))
    expect((await d.listMemberPush(member)).map((s) => s.endpoint)).toEqual([sub(2).endpoint])
    const dev2 = (await d.getDevice(await connect(d)))!
    await d.saveDevicePush(dev2.id, sub(2))
    expect(await d.hasDevicePush(dev1.id)).toBe(false)
    expect(await d.hasDevicePush(dev2.id)).toBe(true)
    await d.removeDevicePushByEndpoint(sub(2).endpoint)
    expect(await d.listMemberPush(member)).toEqual([])
    await d.saveDevicePush(dev1.id, sub(3))
    await d.removeDevicePush(dev1.id)
    expect(await d.hasDevicePush(dev1.id)).toBe(false)
    await d.saveDevicePush(dev1.id, sub(4))
    await d.revokeDevice(PUSAT, member, dev1.id)
    expect((await db.pool.query('SELECT 1 FROM device_push')).rows).toHaveLength(0)
    await d.saveDevicePush(dev2.id, sub(5))
    await d.revokeSelf(dev2.id)
    expect((await db.pool.query('SELECT 1 FROM device_push')).rows).toHaveLength(0)
    const dev3 = (await d.getDevice(await connect(d)))!
    await d.saveDevicePush(dev3.id, sub(6))
    await d.revokeAccess(member, null)
    expect((await db.pool.query('SELECT 1 FROM device_push')).rows).toHaveLength(0)
    const dev4 = (await d.getDevice(await connect(d)))!
    await d.saveDevicePush(dev4.id, sub(7))
    await db.pool.query('DELETE FROM members WHERE id = $1', [member])
    expect((await db.pool.query('SELECT 1 FROM device_push')).rows).toHaveLength(0)
  })
})
