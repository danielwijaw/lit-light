import path from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { runMigrations, type MigrationPool } from '@/lib/db/migrate'

export const MIGRATIONS_DIR = path.resolve('db/migrations')

/**
 * Database sementara untuk tes integrasi: Postgres sungguhan (WASM) di memori, tanpa instalasi/Docker/jaringan.
 * Hilang saat tes selesai. Tidak pernah menyentuh Neon atau data asli.
 */
export async function createTestDb() {
  const pglite = new PGlite()
  await pglite.waitReady

  // PGlite.query hanya menerima satu perintah; migrasi berisi banyak, jadi tanpa parameter pakai exec.
  const run = async (sql: string, params?: unknown[]) => {
    if (params) return { rows: (await pglite.query(sql, params)).rows as Record<string, unknown>[] }
    const results = await pglite.exec(sql)
    return { rows: (results.at(-1)?.rows ?? []) as Record<string, unknown>[] }
  }
  const pool: MigrationPool = {
    query: run,
    connect: async () => ({ query: run, release() {} }),
  }
  return { pglite, pool, close: () => pglite.close() }
}

export async function createMigratedTestDb() {
  const db = await createTestDb()
  await runMigrations(db.pool, MIGRATIONS_DIR)
  return db
}
