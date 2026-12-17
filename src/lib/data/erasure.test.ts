import { afterEach, describe, expect, it, vi } from 'vitest'
import { memberFromForm } from '@/lib/members/schema'

const validInput = () => {
  const fd = new FormData()
  fd.set('fullName', 'Coba Ubah')
  const r = memberFromForm(fd)
  if (!r.success) throw new Error('tidak sah')
  return r.data
}

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  const members = await import('./members')
  const family = await import('./family')
  const erasure = await import('./erasure')
  const id = async (q: string) => (await members.searchMembers('b1', q))[0].id
  return { members, family, erasure, id }
}
afterEach(() => vi.unstubAllEnvs())

describe('anonimkan (mode mock)', () => {
  it('menghapus data pribadi, menyisakan tahun lahir/jenis kelamin/status, menarik persetujuan, menutup pengubahan', async () => {
    const { members, family, erasure, id } = await load()
    const siti = await id('Siti')
    await family.grantConsent(
      'b1',
      siti,
      { purpose: 'foto', method: 'lisan', grantedBy: null },
      'u1',
    )
    expect(await erasure.anonymizeSubject('b1', siti)).toBe('ok')
    const m = (await members.getMember('b1', siti))!
    expect(m).toMatchObject({
      fullName: 'Anggota anonim',
      nickname: '',
      wa: '',
      birthMonth: null,
      birthDay: null,
      birthYear: 1980,
      sex: 'P',
      household: null,
      lifeStatus: 'hidup',
    })
    expect(m.anonymizedAt).toBeTruthy()
    expect((await family.listConsents('b1', siti))[0].withdrawnAt).toBeTruthy()
    expect(await members.searchMembers('b1', 'siti')).toEqual([])
    expect(await erasure.anonymizeSubject('b1', siti)).toBe('already')
    expect(await members.updateMember('b1', siti, validInput())).toEqual({
      ok: false,
      reason: 'not_found',
    })
  })
  it('rumah tangga tanpa anggota tersisa ikut hilang; yang masih berpenghuni tetap', async () => {
    const { members, erasure, id } = await load()
    const names = async () => (await members.listHouseholds('b1')).map((h) => h.name)
    expect(await names()).toContain('Keluarga Contoh Dua')
    await erasure.anonymizeSubject('b1', await id('Bapak'))
    expect(await names()).not.toContain('Keluarga Contoh Dua')
    await erasure.anonymizeSubject('b1', await id('Andi'))
    expect(await names()).toContain('Keluarga Contoh Satu')
  })
  it('jemaat tak ada atau cabang lain → not_found', async () => {
    const { erasure, id, members } = await load()
    const andi = await id('Andi')
    await members.listMembers('b2')
    expect(await erasure.anonymizeSubject('b2', andi)).toBe('not_found')
    expect(await erasure.eraseSubject('b2', andi)).toBe('not_found')
  })
})

describe('hapus permanen (mode mock)', () => {
  it('menghapus jemaat, hubungan keluarga, dan persetujuan; wali yang dihapus melepas tautan persetujuan', async () => {
    const { members, family, erasure, id } = await load()
    const [andi, dewi] = [await id('Andi'), await id('Dewi')]
    await family.grantConsent(
      'b1',
      dewi,
      { purpose: 'foto', method: 'form', grantedBy: andi },
      'u1',
    )
    await family.grantConsent(
      'b1',
      andi,
      { purpose: 'warta', method: 'lisan', grantedBy: null },
      'u1',
    )
    expect(await erasure.eraseSubject('b1', andi)).toBe('ok')
    expect(await members.getMember('b1', andi)).toBeNull()
    expect((await family.getFamily('b1', dewi)).parents.map((p) => p.fullName)).toEqual([
      'Siti Contoh',
    ])
    expect((await family.listConsents('b1', dewi))[0].grantedByName).toBeNull()
    expect(await family.listConsents('b1', andi)).toEqual([])
    expect(await erasure.eraseSubject('b1', andi)).toBe('not_found')
  })
  it('hapus orang terakhir dalam rumah tangga menghapus rumah tangganya', async () => {
    const { members, erasure, id } = await load()
    await erasure.eraseSubject('b1', await id('Bapak'))
    expect((await members.listHouseholds('b1')).map((h) => h.name)).not.toContain(
      'Keluarga Contoh Dua',
    )
  })
})

describe('forgetMockMember di luar mode mock', () => {
  it('tidak melakukan apa-apa', async () => {
    vi.resetModules()
    vi.stubEnv('USE_MOCK_DATA', 'false')
    vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
    vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
    const family = await import('./family')
    expect(family.forgetMockMember('x')).toBeUndefined()
  })
})
