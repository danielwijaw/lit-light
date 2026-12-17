import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseMemberCsv } from '@/lib/members/import'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  return { imp: await import('./members-import'), members: await import('./members') }
}
afterEach(() => vi.unstubAllEnvs())

const HEAD = 'nama_lengkap,tanggal_lahir,rumah_tangga,alamat'
const rows = (body: string) => parseMemberCsv(`${HEAD}\n${body}`).rows

describe('importMembers (mode mock)', () => {
  it('memeriksa tanpa menyimpan (dry run) tetapi melaporkan hitungan yang sama', async () => {
    const { imp, members } = await load()
    const body = 'Baru Satu,1990-01-01,Keluarga Baru,Jl. A\nBaru Dua,,Keluarga Baru,'
    const before = (await members.listAllMembers('b1')).length
    expect(await imp.importMembers('b1', rows(body), true)).toEqual({
      total: 2,
      created: 2,
      duplicates: [],
      errors: [],
    })
    expect(await members.listAllMembers('b1')).toHaveLength(before)
    expect(await imp.importMembers('b1', rows(body), false)).toMatchObject({ total: 2, created: 2 })
    expect(await members.listAllMembers('b1')).toHaveLength(before + 2)
  })
  it('baris dengan rumah tangga yang sama berbagi satu rumah tangga; nama yang sudah ada dipakai ulang', async () => {
    const { imp, members } = await load()
    await imp.importMembers(
      'b1',
      rows(
        'Ayah Baru,,Keluarga Baru,Jl. A\nIbu Baru,,keluarga baru,\nAnak Contoh,,Keluarga Contoh Satu,',
      ),
      false,
    )
    const all = await members.listAllMembers('b1')
    const hh = (n: string) => all.find((m) => m.fullName === n)!.household
    expect(hh('Ayah Baru')?.id).toBe(hh('Ibu Baru')?.id)
    expect(hh('Ayah Baru')?.address).toBe('Jl. A')
    expect(hh('Anak Contoh')?.id).toBe(hh('Andi Contoh')?.id)
    expect(
      (await members.listHouseholds('b1')).filter((h) => h.name === 'Keluarga Baru'),
    ).toHaveLength(1)
  })
  it('melewati duplikat (di basis data dan di dalam berkas), tidak menimpa', async () => {
    const { imp, members } = await load()
    const r = await imp.importMembers(
      'b1',
      rows('Andi Contoh,1978-05-03,,\nBaru,1990-01-01,,\nbaru,1990-01-01,,\nBaru,1991-01-01,,'),
      false,
    )
    expect(r).toMatchObject({ created: 2, duplicates: [{ line: 2 }, { line: 4 }] })
    expect((await members.searchMembers('b1', 'andi')).length).toBe(1)
  })
  it('baris bergalat dilaporkan, baris sah tetap masuk', async () => {
    const { imp } = await load()
    const r = await imp.importMembers('b1', rows('Sah,,,\n,1990-01-01,,\nBuruk,kemarin,,'), false)
    expect(r.created).toBe(1)
    expect(r.errors.map((e) => e.line)).toEqual([3, 4])
    expect(r.errors[0].messages.join()).toContain('nama_lengkap')
  })
})
