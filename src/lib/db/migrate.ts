import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'

/** Subset Pool/Client yang dibutuhkan runner (memudahkan tes tanpa database). */
export interface Queryable {
  query(sql: string, params?: unknown[]): Promise<{ rows: Record<string, unknown>[] }>
}
export interface MigrationPool extends Queryable {
  connect(): Promise<Queryable & { release(): void }>
}

const FILE_PATTERN = /^\d{3}_[a-z0-9_]+\.sql$/

/** Menjalankan db/migrations/NNN_nama.sql yang belum tercatat, urut, masing-masing dalam transaksi. */
export async function runMigrations(pool: MigrationPool, dir: string): Promise<string[]> {
  await pool.query(
    'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
  )
  const done = new Set(
    (await pool.query('SELECT name FROM schema_migrations')).rows.map((r) => String(r.name)),
  )
  const files = (await readdir(dir)).filter((f) => FILE_PATTERN.test(f)).sort()
  const applied: string[] = []

  for (const file of files) {
    if (done.has(file)) continue
    const sql = await readFile(path.join(dir, file), 'utf8')
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(sql)
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file])
      await client.query('COMMIT')
      applied.push(file)
    } catch (error) {
      await client.query('ROLLBACK')
      throw new Error(`Migrasi ${file} gagal: ${error instanceof Error ? error.message : error}`)
    } finally {
      client.release()
    }
  }
  return applied
}
