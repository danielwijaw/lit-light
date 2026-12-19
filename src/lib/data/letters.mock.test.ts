import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => vi.unstubAllEnvs())
async function load() {
  vi.resetModules()
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
  vi.stubEnv('USE_MOCK_DATA', 'true')
  return import('./letters')
}
const input = {
  kind: 'baptis' as const,
  name: 'Baptis v3',
  title: 'Surat',
  body: 'Isi {{nama}}',
  paper: 'A4' as const,
  showLogo: true,
  signerTitle: '',
}

describe('format surat, mode demo', () => {
  it('bawaan selalu ada; buat, daftar, ubah, hapus', async () => {
    const m = await load()
    expect((await m.listFormats()).every((f) => f.builtin)).toBe(true)
    const a = await m.createFormat(input)
    if (!a.ok) throw new Error('gagal')
    expect(await m.createFormat({ ...input, name: 'BAPTIS V3' })).toEqual({
      ok: false,
      reason: 'exists',
    })
    const all = await m.listFormats('baptis')
    expect(all.find((f) => f.id === a.id)).toMatchObject({ name: 'Baptis v3', builtin: false })
    expect((await m.listFormats('nikah')).some((f) => f.id === a.id)).toBe(false)
    expect((await m.getFormat(a.id))?.id).toBe(a.id)
    expect((await m.getFormat('bawaan-nikah-v1'))?.builtin).toBe(true)
    expect(await m.getFormat('tidak-ada')).toBeNull()

    const b = await m.createFormat({ ...input, name: 'Lain' })
    if (!b.ok) throw new Error('gagal')
    expect(await m.updateFormat(b.id, { ...input, name: 'baptis v3' })).toEqual({
      ok: false,
      reason: 'exists',
    })
    expect(await m.updateFormat(b.id, { ...input, name: 'Lain', title: 'Baru' })).toEqual({
      ok: true,
      id: b.id,
    })
    expect((await m.getStoredFormat(b.id))?.title).toBe('Baru')
    expect(await m.updateFormat('nope', input)).toEqual({ ok: false, reason: 'not_found' })
    expect(await m.deleteFormat(b.id)).toBe(true)
    expect(await m.deleteFormat(b.id)).toBe(false)
    m.resetMockLetters()
    expect(await m.listStoredFormats()).toEqual([])
  })
})
