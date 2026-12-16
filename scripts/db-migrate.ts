// Pembungkus tipis; logikanya ada (dan dites) di src/lib/db/migrate.ts. Jalankan lewat `pnpm db:migrate`.
import path from 'node:path'
import { getPool } from '../src/lib/db/client.ts'
import { getEnv } from '../src/lib/env.ts'
import { runMigrations, type MigrationPool } from '../src/lib/db/migrate.ts'

const { DATABASE_URL } = getEnv()
if (!DATABASE_URL) throw new Error('db:migrate butuh DATABASE_URL.')
const host = new URL(DATABASE_URL).host
console.log(`Menjalankan migrasi ke ${host} (pastikan ini branch dev, bukan production).`)
const pool = getPool()
const applied = await runMigrations(pool as unknown as MigrationPool, path.resolve('db/migrations'))
console.log(applied.length ? `Diterapkan: ${applied.join(', ')}` : 'Tidak ada migrasi baru.')
await pool.end()
