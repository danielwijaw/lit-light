import { connection } from 'next/server'
import { getChurchProfile } from '@/lib/data/church'
import { OG_SIZE, ogCard } from '@/lib/weeks/image'

export const alt = 'Beranda gereja'
export const size = OG_SIZE
export const contentType = 'image/png'

export default async function Image() {
  // Dinamis: nama gereja berasal dari DB, jangan dibekukan saat build.
  await connection()
  const church = await getChurchProfile()
  if (!church) return ogCard('Lit Light', 'Pelita kecil untuk gereja kecil')
  return ogCard(church.name, church.city || 'Selamat datang', church.tagline)
}
