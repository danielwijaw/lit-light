import { afterEach, describe, expect, it, vi } from 'vitest'
import { memberFromForm } from '@/lib/members/schema'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'

const [B1, B2] = [DEMO_BRANCHES[0].id, DEMO_BRANCHES[1].id]
const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  const members = await import('./members')
  const erasure = await import('./erasure')
  const id = async (q: string) => (await members.searchMembers(B1, q))[0].id
  return { members, erasure, id }
}
afterEach(() => vi.unstubAllEnvs())

describe('lintas cabang (mode mock)', () => {
  it('daftarkan juga: aktif di dua cabang; ulang → exists; diarsipkan di tujuan → diaktifkan lagi', async () => {
    const { members, id } = await load()
    const andi = await id('Andi')
    expect(await members.joinBranch(B1, andi, B2, 'simpatisan')).toBe('ok')
    expect(await members.memberBranches(andi)).toEqual([
      { branchId: B1, status: 'tetap', archived: false },
      { branchId: B2, status: 'simpatisan', archived: false },
    ])
    expect(await members.joinBranch(B1, andi, B2, 'tetap')).toBe('exists')
    await members.archiveMember(B2, andi, { reason: 'keluar', on: '2026-01-01' })
    expect(await members.joinBranch(B1, andi, B2, 'melayani')).toBe('ok')
    expect((await members.getMember(B2, andi))!).toMatchObject({
      archive: null,
      branchStatus: 'melayani',
    })
    expect(await members.joinBranch(B1, '99999999-9999-4999-8999-999999999999', B2, 'tetap')).toBe(
      'not_found',
    )
  })

  it('pindahkan: diarsipkan (pindah) di asal, pindahan di tujuan; tak bisa dua kali; tujuan aktif → exists', async () => {
    const { members, id } = await load()
    const siti = await id('Siti')
    expect(await members.transferMember(B1, siti, B2, '2026-12-01')).toBe('ok')
    expect((await members.getMember(B1, siti))!.archive).toEqual({
      on: '2026-12-01',
      reason: 'pindah',
    })
    expect((await members.getMember(B2, siti))!).toMatchObject({
      archive: null,
      branchStatus: 'pindahan',
    })
    expect(await members.transferMember(B1, siti, B2, '2026-12-02')).toBe('already')
    const dewi = await id('Dewi')
    await members.joinBranch(B1, dewi, B2, 'tetap')
    expect(await members.transferMember(B1, dewi, B2, '2026-12-01')).toBe('exists')
    expect((await members.getMember(B1, dewi))!.archive).toBeNull()
    expect(
      await members.transferMember(B1, '99999999-9999-4999-8999-999999999999', B2, '2026-12-01'),
    ).toBe('not_found')
  })

  it('pindah ke cabang tempat pernah diarsipkan mengaktifkan baris lama', async () => {
    const { members, id } = await load()
    const andi = await id('Andi')
    await members.joinBranch(B1, andi, B2, 'tetap')
    await members.archiveMember(B2, andi, { reason: 'pindah', on: '2025-01-01' })
    expect(await members.transferMember(B1, andi, B2, '2026-05-05')).toBe('ok')
    expect((await members.getMember(B2, andi))!).toMatchObject({
      archive: null,
      branchStatus: 'pindahan',
    })
  })

  it('ubah data di satu cabang berlaku di cabang lain; anonimkan & hapus di semua cabang', async () => {
    const { members, erasure, id } = await load()
    const andi = await id('Andi')
    await members.joinBranch(B1, andi, B2, 'tetap')
    const fd = new FormData()
    fd.set('fullName', 'Andi Baru')
    const parsed = memberFromForm(fd)
    if (!parsed.success) throw new Error('tidak sah')
    expect((await members.updateMember(B1, andi, parsed.data)).ok).toBe(true)
    expect((await members.getMember(B2, andi))!.fullName).toBe('Andi Baru')
    expect(await erasure.anonymizeSubject(B1, andi)).toBe('ok')
    expect((await members.getMember(B2, andi))!.fullName).toBe('Anggota anonim')
    expect(await erasure.eraseSubject(B1, andi)).toBe('ok')
    expect(await members.getMember(B2, andi)).toBeNull()
    expect(await members.memberBranches(andi)).toEqual([])
  })

  it('gabungan: tiap orang sekali, keanggotaan aktif didahulukan', async () => {
    const { members, id } = await load()
    const andi = await id('Andi')
    await members.joinBranch(B1, andi, B2, 'melayani')
    await members.archiveMember(B1, andi, { reason: 'pindah', on: '2026-01-01' })
    const all = await members.listCombinedMembers()
    const rows = all.filter((m) => m.id === andi)
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ archive: null, branchStatus: 'melayani' })
    expect(new Set(all.map((m) => m.id)).size).toBe(all.length)
  })
})
