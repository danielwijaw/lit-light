import { afterEach, describe, expect, it, vi } from 'vitest'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
// Andi Contoh lahir 3 Mei (mock); 2027-05-03 adalah hari Senin.
const WEEK = '2027-05-03'
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  const members = await import('./members')
  const family = await import('./family')
  family.resetMockFamily()
  const b = await import('./birthdays')
  const id = async (q: string) => (await members.searchMembers('b1', q))[0].id
  return { members, family, b, id }
}
afterEach(() => vi.unstubAllEnvs())

describe('ulang tahun publik berizin (mock)', () => {
  it('hanya yang berizin "ulang_tahun" aktif; di minggu lain kosong; tanpa tahun lahir', async () => {
    const { family, b, id } = await load()
    const andi = await id('Andi')
    expect(await b.publicBirthdays('b1', WEEK)).toEqual([])
    await family.grantConsent(
      'b1',
      andi,
      { purpose: 'warta', method: 'lisan', grantedBy: null },
      'u1',
    )
    expect(await b.publicBirthdays('b1', WEEK)).toEqual([])
    await family.grantConsent(
      'b1',
      andi,
      { purpose: 'ulang_tahun', method: 'lisan', grantedBy: null },
      'u1',
    )
    expect(await b.publicBirthdays('b1', WEEK)).toEqual([
      { date: '2027-05-03', names: ['Andi C.'] },
    ])
    expect(await b.publicBirthdays('b1', '2027-05-10')).toEqual([])
    expect(JSON.stringify(await b.publicBirthdays('b1', WEEK))).not.toContain('1978')
    const [c] = (await family.listConsents('b1', andi)).filter((x) => x.purpose === 'ulang_tahun')
    await family.withdrawConsent('b1', andi, c.id)
    expect(await b.publicBirthdays('b1', WEEK)).toEqual([])
  })
  it('meninggal dan diarsipkan tidak tampil', async () => {
    const { members, family, b, id } = await load()
    const andi = await id('Andi')
    await family.grantConsent(
      'b1',
      andi,
      { purpose: 'ulang_tahun', method: 'lisan', grantedBy: null },
      'u1',
    )
    await members.archiveMember('b1', andi, { on: '2027-01-01', reason: 'pindah' })
    expect(await b.publicBirthdays('b1', WEEK)).toEqual([])
  })
})
