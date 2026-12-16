import { Pool } from '@neondatabase/serverless'
import { getEnv } from '../env.ts'

// Satu-satunya tempat yang tahu driver Postgres apa yang dipakai. Skema memakai SQL Postgres biasa,
// jadi pindah dari Neon ke Postgres lain cukup mengganti DATABASE_URL (dan driver di file ini bila perlu).
let pool: Pool | undefined

export function getPool(): Pool {
  if (!pool) {
    const { DATABASE_URL } = getEnv()
    if (!DATABASE_URL)
      throw new Error('DATABASE_URL belum diisi (atau nyalakan USE_MOCK_DATA=true).')
    pool = new Pool({ connectionString: DATABASE_URL })
  }
  return pool
}
