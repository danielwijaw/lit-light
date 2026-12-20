// Pembungkus tipis; logikanya di src/lib/db/seed.ts. `pnpm db:seed` (data gereja demo) atau
// `pnpm db:seed --with-admin` (plus akun admin demo) atau `--full` (semua modul terisi, hanya di database kosong).
// JANGAN di database berisi data asli.
import { getPool } from '../src/lib/db/client.ts'
import { seedDemo } from '../src/lib/db/seed.ts'
import { getEnv } from '../src/lib/env.ts'

const { DATABASE_URL } = getEnv()
if (!DATABASE_URL) throw new Error('db:seed butuh DATABASE_URL.')
const full = process.argv.includes('--full')
const withAdmin = full || process.argv.includes('--with-admin')
console.log(
  `Mengisi data demo fiktif ke ${new URL(DATABASE_URL).host}${withAdmin ? ' (+ admin demo)' : ''}${full ? ' (data lengkap)' : ''}.`,
)
const pool = getPool()
await seedDemo(pool, { withAdmin, full })
console.log('Selesai.')
await pool.end()
