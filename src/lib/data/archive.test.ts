import { afterEach, describe, expect, it, vi } from 'vitest'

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
  const id = async (q: string) => (await members.searchMembers('b1', q))[0].id
  return { members, family, id }
}
afterEach(() => vi.unstubAllEnvs())

describe('arsip jemaat (mode mock)', () => {
  it('arsipkan: hilang dari daftar, pencarian, ekspor, pilihan keluarga; tetap terbaca dan di arsip', async () => {
    const { members, family, id } = await load()
    const andi = await id('Andi')
    expect(await members.archiveMember('b1', andi, { reason: 'pindah', on: '2026-12-01' })).toBe(
      'ok',
    )
    expect((await members.listMembers('b1')).items.map((m) => m.fullName)).not.toContain(
      'Andi Contoh',
    )
    expect(await members.searchMembers('b1', 'Andi')).toEqual([])
    expect((await members.listAllMembers('b1')).map((m) => m.fullName)).not.toContain('Andi Contoh')
    expect((await members.listAllMembers('b1', 'all')).map((m) => m.fullName)).toContain(
      'Andi Contoh',
    )
    const siti = (await members.listMembers('b1')).items.find((m) => m.fullName === 'Siti Contoh')!
    expect((await family.listLinkOptions('b1', siti.id)).map((o) => o.fullName)).not.toContain(
      'Andi Contoh',
    )
    expect((await members.getMember('b1', andi))!.archive).toEqual({
      on: '2026-12-01',
      reason: 'pindah',
    })
    expect(await members.listArchived('b1')).toEqual([
      { id: andi, fullName: 'Andi Contoh', on: '2026-12-01', reason: 'pindah' },
    ])
  })

  it('tidak bisa diubah saat diarsipkan; dua kali ditolak; pulihkan mengembalikan', async () => {
    const { members, id } = await load()
    const andi = await id('Andi')
    await members.archiveMember('b1', andi, { reason: 'keluar', on: '2026-01-02' })
    expect(await members.archiveMember('b1', andi, { reason: 'keluar', on: '2026-01-03' })).toBe(
      'already',
    )
    const fd = new FormData()
    fd.set('fullName', 'Ganti')
    const parsed = (await import('@/lib/members/schema')).memberFromForm(fd)
    if (!parsed.success) throw new Error('tidak sah')
    expect(await members.updateMember('b1', andi, parsed.data)).toEqual({
      ok: false,
      reason: 'not_found',
    })
    expect(await members.restoreMember('b1', andi)).toBe('ok')
    expect(await members.restoreMember('b1', andi)).toBe('not_archived')
    expect((await members.searchMembers('b1', 'Andi')).length).toBe(1)
    expect(await members.listArchived('b1')).toEqual([])
  })

  it('alasan meninggal menandai status meninggal; id asing → not_found; urut arsip terbaru dulu', async () => {
    const { members, id } = await load()
    const siti = await id('Siti')
    const dewi = await id('Dewi')
    await members.archiveMember('b1', siti, { reason: 'meninggal', on: '2026-03-01' })
    await members.archiveMember('b1', dewi, { reason: 'lainnya', on: '2026-05-01' })
    expect((await members.getMember('b1', siti))!.lifeStatus).toBe('meninggal')
    expect((await members.listArchived('b1')).map((a) => a.fullName)).toEqual([
      'Dewi Contoh',
      'Siti Contoh',
    ])
    const ghost = '99999999-9999-4999-8999-999999999999'
    expect(await members.archiveMember('b1', ghost, { reason: 'pindah', on: '2026-01-01' })).toBe(
      'not_found',
    )
    expect(await members.restoreMember('b1', ghost)).toBe('not_found')
  })
})
