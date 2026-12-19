import { z } from 'zod'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { getGrants } from '@/lib/data/grants'
import { getMarkedMedia } from '@/lib/data/media'
import { getStorage } from '@/lib/storage'

/** Unduh cadangan gambar yang ditandai hapus. Hanya Admin Gereja, hanya berkas yang memang ditandai. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const session = await getSession()
  if (!session) return new Response('Perlu masuk', { status: 401 })
  if (!can({ grants: await getGrants(session.user.id) }, 'user.manage', null))
    return new Response('Tidak diizinkan', { status: 403 })
  const id = z.uuid().safeParse((await ctx.params).id)
  const media = id.success ? await getMarkedMedia(id.data) : null
  const file = media ? await getStorage().get(media.key) : null
  if (!media || !file) return new Response('Tidak ditemukan', { status: 404 })
  return new Response(Buffer.from(file.bytes), {
    headers: {
      'Content-Type': file.mime,
      'Content-Disposition': `attachment; filename="gambar-${media.id}.webp"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
