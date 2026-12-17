import { z } from 'zod'
import { selectEvents, buildIcs } from '@/lib/calendar/events'
import { getChurchProfile } from '@/lib/data/church'
import { listEvents } from '@/lib/data/events'
import { getPrimaryBranchId } from '@/lib/data/weeks'

/** Unduhan/langganan .ics (publik): semua acara, atau satu acara lewat `?id=`. Hanya data publik. */
export async function GET(request: Request) {
  const rawId = new URL(request.url).searchParams.get('id')
  const id = rawId === null ? null : z.uuid().safeParse(rawId).data
  if (id === undefined) return new Response('Acara tidak ditemukan', { status: 404 })

  const [church, branchId] = await Promise.all([getChurchProfile(), getPrimaryBranchId()])
  const events = selectEvents(await listEvents(branchId), id)
  if (!events) return new Response('Acara tidak ditemukan', { status: 404 })

  return new Response(buildIcs(church?.name ?? 'Lit Light', events), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'attachment; filename="kalender-gereja.ics"',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
