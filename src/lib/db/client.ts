import { Pool as NeonPool } from '@neondatabase/serverless'
import pg from 'pg'
import { getEnv } from '../env.ts'

// Satu-satunya tempat yang tahu driver Postgres apa yang dipakai. Neon (`*.neon.tech`) lewat driver serverless
// (WebSocket); Postgres biasa (Docker/self-hosted, docs/install.md §10) lewat `pg`. Keduanya berbagi API
// `query`/`connect`/`end` yang dipakai seluruh kode, jadi tipe Neon dipakai untuk keduanya.
let pool: NeonPool | undefined

const isNeon = (url: string) => new URL(url).hostname.endsWith('.neon.tech')

export function getPool(): NeonPool {
  if (!pool) {
    const { DATABASE_URL } = getEnv()
    if (!DATABASE_URL)
      throw new Error('DATABASE_URL belum diisi (atau nyalakan USE_MOCK_DATA=true).')
    pool = isNeon(DATABASE_URL)
      ? new NeonPool({ connectionString: DATABASE_URL })
      : (new pg.Pool({ connectionString: DATABASE_URL }) as unknown as NeonPool)
  }
  return pool
}
