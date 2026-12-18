import sharp from 'sharp'
import { afterEach, describe, expect, it, vi } from 'vitest'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
afterEach(() => vi.unstubAllEnvs())

describe('/media/<id>', () => {
  it('melayani gambar dengan cache panjang; id asing atau tak ada → 404', async () => {
    vi.resetModules()
    for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
    const { GET } = await import('./[id]/route')
    const { uploadImage } = await import('@/lib/media/upload')
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#fff' } })
      .png()
      .toBuffer()
    const r = await uploadImage(new File([new Uint8Array(png)], 'a.png'), 'photo', 'u1')
    if (!r.ok) throw new Error('unggah gagal')
    const ok = await GET(new Request('http://x/media/a'), { params: Promise.resolve({ id: r.id }) })
    expect(ok.status).toBe(200)
    expect(ok.headers.get('Content-Type')).toBe('image/webp')
    expect(ok.headers.get('Cache-Control')).toContain('immutable')
    expect(ok.headers.get('X-Content-Type-Options')).toBe('nosniff')
    expect((await sharp(Buffer.from(await ok.arrayBuffer())).metadata()).format).toBe('webp')
    for (const id of ['bukan-uuid', '00000000-0000-4000-8000-000000000000']) {
      const res = await GET(new Request('http://x/media/a'), { params: Promise.resolve({ id }) })
      expect(res.status).toBe(404)
    }
  })
})
