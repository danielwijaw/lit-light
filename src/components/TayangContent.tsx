import { connection } from 'next/server'
import { buildSlides } from '@/lib/weeks/slides'
import { weekStart } from '@/lib/weeks/content'
import { getHomeData } from './HomeContent'
import { TayangPlayer } from './TayangPlayer'

/** Mode tayang publik: hanya isi yang sudah terbit (cache yang sama dengan beranda). */
export async function TayangContent() {
  await connection()
  const startsOn = weekStart(new Date())
  const { church, week } = await getHomeData(startsOn)
  if (!church || !week) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-board p-12 text-3xl text-on-board">
        Minggu ini belum diterbitkan.
      </main>
    )
  }
  return <TayangPlayer slides={buildSlides(church.name, startsOn, week)} />
}
