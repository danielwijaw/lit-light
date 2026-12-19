import { loginKeyHash } from '@/lib/auth/login-key'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'

// Pembatasan percobaan masuk per nama pengguna/email (D-70): 5 gagal dalam 15 menit → kunci sementara.
// Yang disimpan hanya hash pengenal dan waktu, tanpa IP. Konsekuensinya orang lain bisa mengunci akun yang
// sengaja ditebak selama 15 menit; itu dipilih daripada membiarkan tebakan sandi tanpa batas.
export const MAX_FAILURES = 5
export const WINDOW_MINUTES = 15

const keyOf = loginKeyHash

const mockFailures = new Map<string, number[]>()

function recent(times: number[]) {
  const since = Date.now() - WINDOW_MINUTES * 60_000
  return times.filter((t) => t >= since)
}

export async function isLoginLocked(identifier: string): Promise<boolean> {
  const key = keyOf(identifier)
  if (getEnv().USE_MOCK_DATA) return recent(mockFailures.get(key) ?? []).length >= MAX_FAILURES
  const r = await getPool().query(
    `SELECT count(*)::int AS n FROM login_attempts
      WHERE key_hash = $1 AND attempted_at > now() - make_interval(mins => $2)`,
    [key, WINDOW_MINUTES],
  )
  return Number(r.rows[0]?.n ?? 0) >= MAX_FAILURES
}

export async function recordLoginFailure(identifier: string): Promise<void> {
  const key = keyOf(identifier)
  if (getEnv().USE_MOCK_DATA) {
    mockFailures.set(key, [...recent(mockFailures.get(key) ?? []), Date.now()])
    return
  }
  const pool = getPool()
  await pool.query('INSERT INTO login_attempts (key_hash) VALUES ($1)', [key])
  // Baris lama dibuang sambil lalu supaya tabel tidak membengkak tanpa perlu cron.
  await pool.query(`DELETE FROM login_attempts WHERE attempted_at < now() - interval '1 day'`)
}

export async function clearLoginFailures(identifier: string): Promise<void> {
  const key = keyOf(identifier)
  if (getEnv().USE_MOCK_DATA) {
    mockFailures.delete(key)
    return
  }
  await getPool().query('DELETE FROM login_attempts WHERE key_hash = $1', [key])
}
