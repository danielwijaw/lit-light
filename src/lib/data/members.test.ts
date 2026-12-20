import { afterEach, describe, expect, it, vi } from 'vitest'
import { memberFromForm, type MemberInput } from '@/lib/members/schema'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  return import('./members')
}
afterEach(() => vi.unstubAllEnvs())

const input = (over: Record<string, string> = {}): MemberInput => {
  const fd = new FormData()
  for (const [k, v] of Object.entries({ fullName: 'Budi Baru', ...over })) fd.set(k, v)
  const r = memberFromForm(fd)
  if (!r.success) throw new Error('masukan tes tidak sah')
  return r.data
}

describe('members (mode mock)', () => {
  it('data contoh per cabang, urut nama, terpisah antar cabang', async () => {
    const m = await load()
    const { items, next } = await m.listMembers('b1')
    expect(items.map((i) => i.fullName)).toEqual([
      'Andi Contoh',
      'Bapak Fiktif',
      'Cahya Tanpa Rumah',
      'Dewi Contoh',
      'Siti Contoh',
    ])
    expect(next).toBeNull()
    await m.createMember('b1', input())
    expect((await m.listMembers('b2')).items).toHaveLength(5)
    expect((await m.listMembers('b1')).items).toHaveLength(6)
  })
  it('paginasi keyset: halaman berikutnya dimulai setelah kursor', async () => {
    const m = await load()
    for (let i = 0; i < 52; i++)
      await m.createMember('b1', input({ fullName: `Warga ${String(i).padStart(2, '0')}` }))
    const p1 = await m.listMembers('b1')
    expect(p1.items).toHaveLength(50)
    expect(p1.next).toBe(p1.items[49].id)
    const p2 = await m.listMembers('b1', p1.next!)
    expect(p2.items).toHaveLength(7)
    expect(p2.next).toBeNull()
    expect(new Set([...p1.items, ...p2.items].map((i) => i.id)).size).toBe(57)
  })
  it('mencari nama atau panggilan tanpa peduli huruf besar; kosong → tidak ada hasil', async () => {
    const m = await load()
    expect((await m.searchMembers('b1', 'ANDI')).map((i) => i.fullName)).toEqual(['Andi Contoh'])
    expect((await m.searchMembers('b1', 'siti')).map((i) => i.fullName)).toEqual(['Siti Contoh'])
    expect(await m.searchMembers('b1', '  ')).toEqual([])
    expect(await m.searchMembers('b1', 'tidak ada')).toEqual([])
  })
  it('membuat dengan rumah tangga baru, lalu menautkan jemaat lain ke rumah tangga itu', async () => {
    const m = await load()
    const a = await m.createMember(
      'b1',
      input({ hh: 'new', hhName: 'Keluarga Baru', hhAddress: 'Jl. X' }),
    )
    expect(a.ok).toBe(true)
    const row = await m.getMember('b1', a.ok ? a.id : '')
    expect(row?.household).toMatchObject({ name: 'Keluarga Baru', address: 'Jl. X' })
    const options = await m.listHouseholds('b1')
    expect(options.map((o) => o.name)).toContain('Keluarga Baru')
    const hid = row!.household!.id
    const b = await m.createMember('b1', input({ fullName: 'Anak Baru', hh: hid }))
    expect(b.ok && (await m.getMember('b1', b.id))?.household?.id).toBe(hid)
  })
  it('menolak rumah tangga milik cabang lain', async () => {
    const m = await load()
    const other = (await m.getMember('b1', (await m.listMembers('b1')).items[0].id))!.household!.id
    await m.listMembers('b2')
    expect(await m.createMember('b2', input({ hh: other }))).toEqual({
      ok: false,
      reason: 'household',
    })
  })
  it('mengubah isian, status cabang, dan melepas rumah tangga; cabang lain tidak bisa mengubah', async () => {
    const m = await load()
    const id = (await m.searchMembers('b1', 'andi'))[0].id
    const r = await m.updateMember(
      'b1',
      id,
      input({
        fullName: 'Andi Diubah',
        branchStatus: 'melayani',
        lifeStatus: 'meninggal',
        wa: '0812-000-1111',
      }),
    )
    expect(r).toEqual({ ok: true, id })
    expect(await m.getMember('b1', id)).toMatchObject({
      fullName: 'Andi Diubah',
      branchStatus: 'melayani',
      lifeStatus: 'meninggal',
      wa: '62812' + '0001111',
      household: null,
    })
    expect(await m.updateMember('b2', id, input())).toEqual({ ok: false, reason: 'not_found' })
    expect(await m.getMember('b2', id)).toBeNull()
    expect(
      await m.updateMember('b1', id, input({ hh: '11111111-1111-4111-8111-111111111111' })),
    ).toEqual({ ok: false, reason: 'household' })
    expect(await m.updateMember('b1', id, input({ hh: 'new', hhName: 'Rumah Baru' }))).toEqual({
      ok: true,
      id,
    })
    expect((await m.getMember('b1', id))?.household?.name).toBe('Rumah Baru')
  })
})

describe('pageMembers (mock)', () => {
  it('halaman bernomor urut nama beserta jumlah seluruhnya', async () => {
    const m = await load()
    const all = (await m.listMembers('b1')).items
    const p1 = await m.pageMembers('b1', 1, 2)
    expect(p1.count).toBeGreaterThanOrEqual(all.length)
    expect(p1.items).toHaveLength(2)
    const p2 = await m.pageMembers('b1', 2, 2)
    expect(p2.items[0].id).not.toBe(p1.items[0].id)
    expect((await m.pageMembers('b1', 0, 2)).items[0].id).toBe(p1.items[0].id)
  })
})
