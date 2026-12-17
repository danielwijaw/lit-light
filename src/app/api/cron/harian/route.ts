import { timingSafeEqual } from 'node:crypto'
import { getEnv } from '@/lib/env'
import { runDaily } from '@/lib/jobs/daily'

const same = (a: string, b: string) => {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/** Dipanggil penjadwal (mis. Vercel Cron) dengan `Authorization: Bearer <CRON_SECRET>`. Tanpa rahasia → mati. */
export async function GET(request: Request) {
  const secret = getEnv().CRON_SECRET
  if (!secret) return Response.json({ error: 'cron_nonaktif' }, { status: 503 })
  const auth = request.headers.get('authorization') ?? ''
  if (!same(auth, `Bearer ${secret}`)) return Response.json({ error: 'tidak_sah' }, { status: 401 })
  return Response.json(await runDaily(), { headers: { 'Cache-Control': 'no-store' } })
}
