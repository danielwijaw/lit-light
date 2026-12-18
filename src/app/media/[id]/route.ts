import { z } from 'zod'
import { getMedia } from '@/lib/data/media'
import { getStorage } from '@/lib/storage'

// Gambar unggahan dilayani dari sini (bukan tautan langsung ke bucket): CSP `img-src 'self'` tetap utuh dan
// id acak tidak bisa ditebak. Isi tidak pernah berubah untuk id yang sama, jadi boleh di-cache lama.
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await ctx.params).id)
  const media = id.success ? await getMedia(id.data) : null
  const file = media ? await getStorage().get(media.key) : null
  if (!media || !file) return new Response('Tidak ditemukan', { status: 404 })
  return new Response(Buffer.from(file.bytes), {
    headers: {
      'Content-Type': media.mime,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
