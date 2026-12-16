import { Pool } from '@neondatabase/serverless'
import { getEnv } from '../env.ts'

// Satu-satunya tempat yang tahu driver Postgres apa yang dipakai. Skema memakai SQL Postgres biasa,
// jadi pindah dari Neon ke Postgres lain cukup mengganti DATABASE_URL (dan driver di file ini bila perlu).
let pool: Pool | undefined

export function getPool(): Pool {
  pool ??= new Pool({ connectionString: getEnv().DATABASE_URL })
  return pool
}
