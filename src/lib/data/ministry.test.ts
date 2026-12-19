import { afterEach, describe, expect, it, vi } from 'vitest'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  const d = await import('./ministry')
  d.resetMockMinistry()
  return d
}
afterEach(() => vi.unstubAllEnvs())
const M1 = '11111111-1111-4111-8111-111111111111'
const M2 = '22222222-2222-4222-8222-222222222222'
const DATE = '2026-12-20'

describe('penatalayanan (mode mock)', () => {
  it('peran: buat, nama kembar (tanpa beda huruf) ditolak, urut nama, hapus + isinya', async () => {
    const d = await load()
    expect(await d.createRole('b1', { name: 'Singer', headcount: 2 })).toBe('ok')
    expect(await d.createRole('b1', { name: 'singer', headcount: 1 })).toBe('exists')
    expect(await d.createRole('b2', { name: 'Singer', headcount: 1 })).toBe('ok')
    await d.createRole('b1', { name: 'Kolektan', headcount: 1 })
    const roles = await d.listRoles('b1')
    expect(roles.map((r) => r.name)).toEqual(['Kolektan', 'Singer'])
    const singer = roles[1]
    await d.addToPool('b1', singer.id, M1)
    await d.assign('b1', singer.id, M1, DATE)
    expect(await d.deleteRole('b2', singer.id)).toBe(false)
    expect(await d.deleteRole('b1', singer.id)).toBe(true)
    expect(await d.listAssignments('b1', DATE)).toEqual([])
    expect((await d.listPool('b1'))[singer.id]).toBeUndefined()
    expect(await d.deleteRole('b1', singer.id)).toBe(false)
  })
  it('tim: tambah, dobel ditolak, cabang lain ditolak, keluarkan membuang jadwal mendatang saja', async () => {
    const d = await load()
    await d.createRole('b1', { name: 'Singer', headcount: 3 })
    const [r] = await d.listRoles('b1')
    expect(await d.addToPool('b1', r.id, M1)).toBe('ok')
    expect(await d.addToPool('b1', r.id, M1)).toBe('already')
    expect(await d.addToPool('b2', r.id, M2)).toBe('not_found')
    expect((await d.listPool('b1'))[r.id]).toEqual([M1])
    await d.assign('b1', r.id, M1, '2026-12-13')
    await d.assign('b1', r.id, M1, '2026-12-27')
    expect(await d.removeFromPool('b2', r.id, M1, '2026-12-20')).toBe(false)
    expect(await d.removeFromPool('b1', r.id, M1, '2026-12-20')).toBe(true)
    expect(await d.removeFromPool('b1', r.id, M1, '2026-12-20')).toBe(false)
    expect(await d.listAssignments('b1', '2026-12-13')).toHaveLength(1)
    expect(await d.listAssignments('b1', '2026-12-27')).toHaveLength(0)
  })
  it('jadwal: wajib anggota tim, tidak dobel, tidak melebihi jumlah, batalkan per cabang', async () => {
    const d = await load()
    await d.createRole('b1', { name: 'Kolektan', headcount: 1 })
    const [r] = await d.listRoles('b1')
    expect(await d.assign('b1', r.id, M1, DATE)).toBe('not_in_pool')
    expect(await d.assign('b2', r.id, M1, DATE)).toBe('not_found')
    await d.addToPool('b1', r.id, M1)
    await d.addToPool('b1', r.id, M2)
    expect(await d.assign('b1', r.id, M1, DATE)).toBe('ok')
    expect(await d.assign('b1', r.id, M1, DATE)).toBe('already')
    expect(await d.assign('b1', r.id, M2, DATE)).toBe('full')
    expect(await d.assign('b1', r.id, M2, '2026-12-27')).toBe('ok')
    const [a] = await d.listAssignments('b1', DATE)
    expect(a).toMatchObject({ roleId: r.id, memberId: M1, status: 'pending', serviceDate: DATE })
    expect(a).not.toHaveProperty('branchId')
    expect(await d.unassign('b2', a.id)).toBe(false)
    expect(await d.unassign('b1', a.id)).toBe(true)
    expect(await d.unassign('b1', a.id)).toBe(false)
  })
  it('jadwal pribadi + menjawab: milik sendiri, belum lewat, belum ditukar', async () => {
    const d = await load()
    await d.createRole('b1', { name: 'Singer', headcount: 3 })
    await d.createRole('b1', { name: 'Kolektan', headcount: 3 })
    const roles = await d.listRoles('b1')
    for (const r of roles) await d.addToPool('b1', r.id, M1)
    await d.assign('b1', roles[1].id, M1, DATE)
    await d.assign('b1', roles[0].id, M1, DATE)
    await d.assign('b1', roles[0].id, M1, '2026-12-13')
    await d.assign('b1', roles[0].id, M1, '2026-12-27')
    const mine = await d.listMemberAssignments(M1, '2026-12-17')
    expect(mine.map((a) => [a.serviceDate, a.roleName])).toEqual([
      [DATE, 'Kolektan'],
      [DATE, 'Singer'],
      ['2026-12-27', 'Kolektan'],
    ])
    expect(await d.listMemberAssignments(M2, '2026-12-17')).toEqual([])
    const a = mine[0]
    expect(await d.respondAssignment(M2, a.id, 'accepted', '2026-12-17')).toBe(false)
    expect(await d.respondAssignment(M1, a.id, 'accepted', '2026-12-21')).toBe(false)
    expect(await d.respondAssignment(M1, a.id, 'declined', '2026-12-17')).toBe(true)
    expect((await d.listMemberAssignments(M1, '2026-12-17'))[0].status).toBe('declined')
  })
  it('rentang tanggal & terakhir bertugas', async () => {
    const d = await load()
    await d.createRole('b1', { name: 'Singer', headcount: 3 })
    const [r] = await d.listRoles('b1')
    await d.addToPool('b1', r.id, M1)
    await d.addToPool('b1', r.id, M2)
    for (const date of ['2026-11-22', '2026-11-29', DATE, '2026-12-27'])
      await d.assign('b1', r.id, M1, date)
    await d.assign('b1', r.id, M2, '2026-11-15')
    expect(
      (await d.listAssignmentsRange('b1', DATE, '2026-12-27')).map((a) => a.serviceDate),
    ).toEqual([DATE, '2026-12-27'])
    expect(await d.listAssignmentsRange('b2', DATE, '2026-12-27')).toEqual([])
    expect(await d.lastServedBefore('b1', DATE)).toEqual({ [M1]: '2026-11-29', [M2]: '2026-11-15' })
    expect(await d.lastServedBefore('b2', DATE)).toEqual({})
  })
  it('minta tukar: milik sendiri, belum lewat, satu terbuka; tolak; ganti petugas menyimpan riwayat', async () => {
    const d = await load()
    await d.createRole('b1', { name: 'Singer', headcount: 1 })
    const [r] = await d.listRoles('b1')
    for (const m of [M1, M2]) await d.addToPool('b1', r.id, m)
    await d.assign('b1', r.id, M1, DATE)
    const [a] = await d.listMemberAssignments(M1, '2026-12-17')
    expect(a.swapRequested).toBe(false)
    expect(await d.requestSwap(M2, a.id, '2026-12-17')).toBe(false)
    expect(await d.requestSwap(M1, a.id, '2026-12-21')).toBe(false)
    expect(await d.requestSwap(M1, a.id, '2026-12-17')).toBe(true)
    expect(await d.requestSwap(M1, a.id, '2026-12-17')).toBe(true)
    expect((await d.listMemberAssignments(M1, '2026-12-17'))[0].swapRequested).toBe(true)
    const swaps = await d.listOpenSwaps('b1')
    expect(swaps).toHaveLength(1)
    expect(await d.listOpenSwaps('b2')).toEqual([])
    expect(await d.rejectSwap('b2', swaps[0].id)).toBe(false)
    expect(await d.rejectSwap('b1', swaps[0].id)).toBe(true)
    expect(await d.rejectSwap('b1', swaps[0].id)).toBe(false)
    expect((await d.listMemberAssignments(M1, '2026-12-17'))[0].swapRequested).toBe(false)

    await d.requestSwap(M1, a.id, '2026-12-17')
    expect(await d.replaceAssignment('b2', a.id, M2)).toBe('not_found')
    expect(await d.replaceAssignment('b1', a.id, 'luar-tim')).toBe('not_in_pool')
    expect(await d.replaceAssignment('b1', a.id, M1)).toBe('already')
    expect(await d.replaceAssignment('b1', a.id, M2)).toBe('ok')
    expect(await d.replaceAssignment('b1', a.id, M2)).toBe('not_found')
    expect(await d.listOpenSwaps('b1')).toEqual([])
    const day = await d.listAssignments('b1', DATE)
    expect(day.map((x) => [x.memberId, x.status]).sort()).toEqual([
      [M1, 'swapped'],
      [M2, 'pending'],
    ])
    // yang ditukar tidak menghabiskan kuota dan tidak bisa menjawab/minta tukar lagi
    expect(await d.assign('b1', r.id, M1, '2026-12-27')).toBe('ok')
    expect(await d.respondAssignment(M1, a.id, 'accepted', '2026-12-17')).toBe(false)
    expect(await d.requestSwap(M1, a.id, '2026-12-17')).toBe(false)
  })
  it('belum konfirmasi per cabang: hanya pending tanpa permintaan tukar; tanpa nama', async () => {
    const d = await load()
    await d.createRole('b1', { name: 'Singer', headcount: 3 })
    await d.createRole('b2', { name: 'Singer', headcount: 3 })
    const [r1] = await d.listRoles('b1')
    const [r2] = await d.listRoles('b2')
    for (const m of [M1, M2]) await d.addToPool('b1', r1.id, m)
    await d.addToPool('b2', r2.id, M1)
    await d.assign('b1', r1.id, M1, DATE)
    await d.assign('b1', r1.id, M2, DATE)
    await d.assign('b2', r2.id, M1, DATE)
    expect(await d.listUnconfirmedByBranch(DATE)).toEqual([
      { branchId: 'b1', count: 2 },
      { branchId: 'b2', count: 1 },
    ])
    expect(await d.listUnconfirmedByBranch('2026-12-21')).toEqual([])
    const day = await d.listAssignments('b1', DATE)
    const a1 = day.find((x) => x.memberId === M1)!
    const a2 = day.find((x) => x.memberId === M2)!
    await d.respondAssignment(M1, a1.id, 'accepted', '2026-12-17')
    await d.requestSwap(M2, a2.id, '2026-12-17')
    expect(await d.listUnconfirmedByBranch(DATE)).toEqual([{ branchId: 'b2', count: 1 }])
  })
  it('kuota tidak dihitung dari yang ditukar; target pengingat hanya yang belum menolak/ditukar', async () => {
    const d = await load()
    await d.createRole('b1', { name: 'Singer', headcount: 1 })
    const [r] = await d.listRoles('b1')
    for (const m of [M1, M2]) await d.addToPool('b1', r.id, m)
    await d.assign('b1', r.id, M1, DATE)
    expect(await d.assign('b1', r.id, M2, DATE)).toBe('full')
    expect(await d.listReminderTargets(DATE)).toEqual([
      expect.objectContaining({ memberId: M1, roleName: 'Singer' }),
    ])
    const [a] = await d.listAssignments('b1', DATE)
    await d.respondAssignment(M1, a.id, 'declined', '2026-12-17')
    expect(await d.listReminderTargets(DATE)).toEqual([])
    await d.respondAssignment(M1, a.id, 'accepted', '2026-12-17')
    expect(await d.listReminderTargets(DATE)).toHaveLength(1)
    expect(await d.listReminderTargets('2026-12-21')).toEqual([])
    await d.replaceAssignment('b1', a.id, M2)
    expect(await d.assign('b1', r.id, M1, DATE)).toBe('already')
  })
})
