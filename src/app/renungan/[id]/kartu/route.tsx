import { getChurchProfile } from '@/lib/data/church'
import { getPublishedDevotional } from '@/lib/data/devotionals'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { photoDataUri } from '@/lib/media/photo'
import { jakartaDate } from '@/lib/weeks/content'
import { STORY_SIZE, verseCard } from '@/lib/weeks/image'

/**
 * Kartu ayat 9:16 untuk dibagikan ke story. Hanya renungan yang sudah tayang dan punya kutipan ayat; selain itu 404.
 * Isinya hanya yang sudah publik di halaman renungan, jadi boleh di-cache singkat.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const item = /^[0-9a-f-]{36}$/i.test(id)
    ? await getPublishedDevotional(id, await getPrimaryBranchId(), jakartaDate(new Date()))
    : null
  if (!item || !item.verseQuote) return new Response('Tidak ditemukan', { status: 404 })
  const church = await getChurchProfile()
  const photo = item.image ? await photoDataUri(item.image.mediaId, STORY_SIZE) : null
  return verseCard(
    {
      quote: item.verseQuote,
      ref: item.verseRef,
      attribution: item.verseAttribution,
      title: item.title,
      churchName: church?.name ?? 'Lit Light',
      theme: church?.theme ?? 'pelita',
    },
    photo ?? undefined,
  )
}
