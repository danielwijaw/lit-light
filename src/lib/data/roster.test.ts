import { afterEach, describe, expect, it, vi } from 'vitest'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
const DATE = '2026-12-20'
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  const members = await import('./members')
  const family = await import('./family')
  const min = await import('./ministry')
  const roster = await import('./roster')
  min.resetMockMinistry()
  family.resetMockFamily()
  const id = async (q: string) => (await members.searchMembers('b1', q))[0].id
  await min.createRole('b1', { name: 'Singer', headcount: 5 })
  await min.createRole('b1', { name: 'Kolektan', headcount: 5 })
  const [kolektan, singer] = await min.listRoles('b1')
  const put = async (role: { id: string }, memberId: string) => {
    await min.addToPool('b1', role.id, memberId)
    await min.assign('b1', role.id, memberId, DATE)
  }
  const consent = (memberId: string) =>
    family.grantConsent(
      'b1',
      memberId,
      { purpose: 'warta', method: 'lisan', grantedBy: null },
      'u1',
    )
  return { members, family, min, roster, id, singer, kolektan, put, consent }
}
afterEach(() => vi.unstubAllEnvs())

describe('petugas publik berizin (mode mock)', () => {
  it('hanya yang punya persetujuan "warta" aktif; nama tampilan, bukan nama lengkap', async () => {
    const t = await load()
    const [andi, siti] = [await t.id('Andi'), await t.id('Siti')]
    await t.put(t.singer, andi)
    await t.put(t.singer, siti)
    await t.consent(andi)
    expect(await t.roster.publicRoster('b1', DATE)).toEqual([
      { roleName: 'Singer', names: ['Andi C.'] },
    ])
    const overview = await t.roster.rosterOverview('b1', DATE)
    expect(overview[0].people.map((p) => [p.fullName, p.visible])).toEqual([
      ['Andi Contoh', true],
      ['Siti Contoh', false],
    ])
    expect(JSON.stringify(await t.roster.publicRoster('b1', DATE))).not.toContain('Contoh')
  })
  it('persetujuan lain (foto) tidak cukup; ditarik → hilang seketika; tanggal lain kosong', async () => {
    const t = await load()
    const andi = await t.id('Andi')
    await t.put(t.singer, andi)
    await t.family.grantConsent(
      'b1',
      andi,
      { purpose: 'foto', method: 'lisan', grantedBy: null },
      'u1',
    )
    expect(await t.roster.publicRoster('b1', DATE)).toEqual([])
    await t.consent(andi)
    expect(await t.roster.publicRoster('b1', DATE)).toHaveLength(1)
    expect(await t.roster.publicRoster('b1', '2026-12-27')).toEqual([])
    const [c] = (await t.family.listConsents('b1', andi)).filter((x) => x.purpose === 'warta')
    await t.family.withdrawConsent('b1', andi, c.id)
    expect(await t.roster.publicRoster('b1', DATE)).toEqual([])
  })
  it('menolak, ditukar, diarsipkan, dianonimkan tidak tampil; kelompok kosong dibuang; urut peran', async () => {
    const t = await load()
    const [andi, siti, dewi] = [await t.id('Andi'), await t.id('Siti'), await t.id('Dewi')]
    for (const m of [andi, siti, dewi]) await t.consent(m).catch(() => undefined)
    await t.put(t.singer, andi)
    await t.put(t.singer, siti)
    await t.put(t.kolektan, andi)
    const day = await t.min.listAssignments('b1', DATE)
    const sitiRow = day.find((a) => a.memberId === siti)!
    await t.min.respondAssignment(siti, sitiRow.id, 'declined', '2026-12-17')
    expect(await t.roster.publicRoster('b1', DATE)).toEqual([
      { roleName: 'Kolektan', names: ['Andi C.'] },
      { roleName: 'Singer', names: ['Andi C.'] },
    ])
    const andiSinger = day.find((a) => a.memberId === andi && a.roleId === t.singer.id)!
    await t.min.addToPool('b1', t.singer.id, dewi)
    await t.min.replaceAssignment('b1', andiSinger.id, dewi)
    expect(
      (await t.roster.publicRoster('b1', DATE)).find((r) => r.roleName === 'Singer'),
    ).toBeUndefined()
    await t.members.archiveMember('b1', andi, { on: '2026-12-01', reason: 'pindah' })
    expect(await t.roster.publicRoster('b1', DATE)).toEqual([])
    const overview = await t.roster.rosterOverview('b1', DATE)
    expect(overview.flatMap((r) => r.people.map((p) => p.status))).not.toContain('swapped')
  })
})
