import { timingSafeEqual } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { resetDemo } from '@/lib/db/demo-reset'
import { getEnv } from '@/lib/env'

const same = (a: string, b: string) => {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

/**
 * Cron tiap 3 hari (vercel.json): kosongkan database demo lalu isi ulang data demo lengkap.
 * Berbahaya di data asli, jadi tiga pagar: `DEMO_MODE=true`, `CRON_SECRET` cocok, dan bukan mode mock.
 */
export async function GET(request: Request) {
  const env = getEnv()
  if (!env.DEMO_MODE) return Response.json({ error: 'bukan_mode_demo' }, { status: 403 })
  if (!env.CRON_SECRET) return Response.json({ error: 'cron_nonaktif' }, { status: 503 })
  const auth = request.headers.get('authorization') ?? ''
  if (!same(auth, `Bearer ${env.CRON_SECRET}`))
    return Response.json({ error: 'tidak_sah' }, { status: 401 })
  if (env.USE_MOCK_DATA) return Response.json({ error: 'mode_mock' }, { status: 409 })
  const result = await resetDemo(getPool())
  return Response.json({ ok: true, ...result }, { headers: { 'Cache-Control': 'no-store' } })
}
