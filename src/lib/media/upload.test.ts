import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const base = { BETTER_AUTH_SECRET: 'x'.repeat(32), NEXT_PUBLIC_APP_URL: 'http://localhost:3000' }
const png = () =>
  sharp({ create: { width: 64, height: 64, channels: 3, background: '#112233' } })
    .png()
    .toBuffer()

async function load(env: Record<string, string>) {
  vi.resetModules()
  for (const [k, v] of Object.entries({ ...base, ...env })) vi.stubEnv(k, v)
  const upload = await import('./upload')
  const storage = await import('@/lib/storage')
  const media = await import('@/lib/data/media')
  return { ...upload, ...storage, ...media }
}
beforeEach(() => vi.resetModules())
afterEach(() => vi.unstubAllEnvs())

describe('uploadImage (mode demo)', () => {
  it('menyimpan WebP bernama acak ke penyimpanan dan mencatat metadata', async () => {
    const m = await load({ USE_MOCK_DATA: 'true' })
    const file = new File([new Uint8Array(await png())], 'foto-pribadi-budi.png', {
      type: 'image/png',
    })
    const r = await m.uploadImage(file, 'photo', 'u1')
    expect(r).toMatchObject({ ok: true, width: 64, height: 64 })
    if (!r.ok) return
    const rec = await m.getMedia(r.id)
    expect(rec?.key).toMatch(/^media\/[0-9a-f-]{36}\.webp$/)
    expect(rec?.key).not.toContain('budi')
    const stored = await m.getStorage().get(rec!.key)
    expect(stored?.mime).toBe('image/webp')
    expect(await m.getMedia('00000000-0000-4000-8000-000000000000')).toBeNull()
    m.resetMockMedia()
    expect(await m.getMedia(r.id)).toBeNull()
    await m.getStorage().remove(rec!.key)
    expect(await m.getStorage().get(rec!.key)).toBeNull()
    m.resetMemoryStorage()
  })
  it('format salah → galat format; tanpa pilihan berkas → null', async () => {
    const m = await load({ USE_MOCK_DATA: 'true' })
    expect(await m.uploadImage(new File(['abc'], 'x.png'), 'photo', 'u1')).toEqual({
      ok: false,
      error: 'format',
    })
    expect(m.pickedFile(null)).toBeNull()
    expect(m.pickedFile('teks')).toBeNull()
    expect(m.pickedFile(new File([], 'kosong.png'))).toBeNull()
  })
})

describe('penyimpanan produksi', () => {
  it('tanpa token dan bukan demo → galat "penyimpanan" yang jelas', async () => {
    const m = await load({ USE_MOCK_DATA: 'false', DATABASE_URL: 'postgresql://u:p@h.example/d' })
    expect(() => m.getStorage()).toThrow(m.StorageNotConfiguredError)
    const file = new File([new Uint8Array(await png())], 'a.png')
    vi.doMock('@/lib/db/client', () => ({ getPool: () => ({ query: vi.fn() }) }))
    expect(await m.uploadImage(file, 'logo', 'u1')).toEqual({ ok: false, error: 'penyimpanan' })
  })
  it('dengan token: memakai Vercel Blob private (put, get, del)', async () => {
    const put = vi.fn()
    const get = vi.fn()
    const del = vi.fn()
    vi.doMock('@vercel/blob', () => ({ put, get, del }))
    const m = await load({
      USE_MOCK_DATA: 'false',
      DATABASE_URL: 'postgresql://u:p@h.example/d',
      BLOB_READ_WRITE_TOKEN: 'tok_test',
    })
    const s = m.getStorage()
    await s.put('media/a.webp', new Uint8Array([1, 2]), 'image/webp')
    expect(put).toHaveBeenCalledWith(
      'media/a.webp',
      expect.any(Buffer),
      expect.objectContaining({ access: 'private', token: 'tok_test', allowOverwrite: false }),
    )
    get.mockResolvedValueOnce({
      statusCode: 200,
      stream: new Response(new Uint8Array([9, 8])).body,
      blob: { contentType: 'image/webp' },
    })
    expect(await s.get('media/a.webp')).toEqual({
      bytes: new Uint8Array([9, 8]),
      mime: 'image/webp',
    })
    get.mockResolvedValueOnce(null)
    expect(await s.get('media/hilang.webp')).toBeNull()
    get.mockResolvedValueOnce({ statusCode: 304, stream: null })
    expect(await s.get('media/a.webp')).toBeNull()
    await s.remove('media/a.webp')
    expect(del).toHaveBeenCalledWith('media/a.webp', { token: 'tok_test' })
    vi.doUnmock('@vercel/blob')
  })
})
