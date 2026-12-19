import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'

// Mode mock: di memori (hilang saat server restart).
const mock = new Map<string, Date>()

/** Hanya untuk tes. */
export function resetMockJobRuns() {
  mock.clear()
}

/**
 * Klaim giliran tugas berkala: true bila belum pernah jalan atau terakhir jalan ≥ `everyMs` lalu, dan saat itu juga
 * dicatat sebagai jalan sekarang (atomik, jadi dua cron bersamaan tidak sama-sama jalan).
 */
export async function claimJobRun(job: string, now: Date, everyMs: number): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    const last = mock.get(job)
    if (last && now.getTime() - last.getTime() < everyMs) return false
    mock.set(job, now)
    return true
  }
  const r = await getPool().query(
    `INSERT INTO job_runs (job, last_run_at) VALUES ($1, $2)
     ON CONFLICT (job) DO UPDATE SET last_run_at = EXCLUDED.last_run_at
       WHERE job_runs.last_run_at <= $2::timestamptz - ($3 * interval '1 millisecond')
     RETURNING job`,
    [job, now.toISOString(), everyMs],
  )
  return r.rows.length > 0
}
