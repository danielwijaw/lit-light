import type { MigrationPool } from './migrate'
import { seedDemo } from './seed'

/**
 * Mengosongkan SELURUH data aplikasi lalu mengisi ulang data demo lengkap, dalam satu transaksi (gagal di tengah =
 * data lama tetap). HANYA untuk deployment demo (`DEMO_MODE=true`); pemanggilnya wajib memeriksanya.
 * Tabel `schema_migrations` dipertahankan. `audit_log` bersifat append-only, jadi pemicunya dimatikan sebentar
 * di dalam transaksi ini saja.
 */
export async function resetDemo(
  pool: MigrationPool,
  now = new Date(),
): Promise<{ tables: number }> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'schema_migrations'`,
    )
    const list = rows.map((r) => `"${String(r.tablename).replaceAll('"', '""')}"`).join(', ')
    await client.query('ALTER TABLE audit_log DISABLE TRIGGER audit_log_no_truncate')
    await client.query(`TRUNCATE ${list} RESTART IDENTITY CASCADE`)
    await client.query('ALTER TABLE audit_log ENABLE TRIGGER audit_log_no_truncate')
    await seedDemo(client, { withAdmin: true, full: true })
    await client.query(
      `INSERT INTO job_runs (job, last_run_at) VALUES ('demo-reset', $1)
       ON CONFLICT (job) DO UPDATE SET last_run_at = EXCLUDED.last_run_at`,
      [now],
    )
    await client.query('COMMIT')
    return { tables: rows.length }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
