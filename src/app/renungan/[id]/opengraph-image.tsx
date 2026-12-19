import { getChurchProfile } from '@/lib/data/church'
import { getPublishedDevotional } from '@/lib/data/devotionals'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { photoDataUri } from '@/lib/media/photo'
import { OG_SIZE, ogCard } from '@/lib/weeks/image'
import { jakartaDate } from '@/lib/weeks/content'

export const alt = 'Renungan'
export const size = OG_SIZE
export const contentType = 'image/png'

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const church = await getChurchProfile()
  const name = church?.name ?? 'Lit Light'
  // Hanya renungan yang sudah terbit yang boleh tampil di kartu; selain itu kartu umum.
  const item = /^[0-9a-f-]{36}$/i.test(id)
    ? await getPublishedDevotional(id, await getPrimaryBranchId(), jakartaDate(new Date()))
    : null
  if (!item) return ogCard('Renungan', name)
  const photo = item.image ? await photoDataUri(item.image.mediaId, OG_SIZE) : null
  return ogCard(item.title, name, item.verseRef, photo ?? undefined)
}
