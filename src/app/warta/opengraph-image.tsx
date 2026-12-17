import { loadWarta } from '@/lib/data/warta'
import { OG_SIZE, ogCard } from '@/lib/weeks/image'
import { sundayLabel } from '@/lib/weeks/content'

export const alt = 'Warta jemaat'
export const size = OG_SIZE
export const contentType = 'image/png'

export default async function Image() {
  const warta = await loadWarta()
  if (!warta) return ogCard('Warta jemaat', 'Lit Light')
  return ogCard(
    `Warta ${sundayLabel(warta.startsOn)}`,
    warta.church.name,
    warta.week.liturgicalName,
  )
}
