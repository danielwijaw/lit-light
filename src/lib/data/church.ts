import { getEnv } from '@/lib/env'
import { getPool } from '@/lib/db/client'
import { DEMO_CHURCH } from '@/lib/mock/fixtures'

export type ServiceTime = { dayOfWeek: number; startTime: string; label: string }
export type ChurchProfile = { name: string; tagline: string; serviceTimes: ServiceTime[] }

/** Satu-satunya pintu data profil gereja: fixture (mode mock) atau Postgres. */
export async function getChurchProfile(): Promise<ChurchProfile | null> {
  if (getEnv().USE_MOCK_DATA) {
    const { name, tagline, serviceTimes } = DEMO_CHURCH
    return { name, tagline, serviceTimes }
  }

  const pool = getPool()
  const church = await pool.query(
    'SELECT id, name, tagline FROM churches ORDER BY created_at LIMIT 1',
  )
  const row = church.rows[0]
  if (!row) return null

  const times = await pool.query(
    `SELECT day_of_week, to_char(start_time, 'HH24:MI') AS start_time, label
       FROM service_times WHERE church_id = $1 ORDER BY day_of_week, start_time`,
    [row.id],
  )
  return {
    name: String(row.name),
    tagline: String(row.tagline ?? ''),
    serviceTimes: times.rows.map((t) => ({
      dayOfWeek: Number(t.day_of_week),
      startTime: String(t.start_time),
      label: String(t.label),
    })),
  }
}
