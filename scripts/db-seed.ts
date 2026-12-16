// Pembungkus tipis; logikanya di src/lib/db/seed.ts. `pnpm db:seed` (data gereja demo) atau
// `pnpm db:seed --with-admin` (plus akun admin demo — JANGAN di database berisi data asli).
import { getPool } from '../src/lib/db/client.ts'
import { seedDemo } from '../src/lib/db/seed.ts'
import { getEnv } from '../src/lib/env.ts'

const { DATABASE_URL } = getEnv()
if (!DATABASE_URL) throw new Error('db:seed butuh DATABASE_URL.')
const withAdmin = process.argv.includes('--with-admin')
console.log(
  `Mengisi data demo fiktif ke ${new URL(DATABASE_URL).host}${withAdmin ? ' (+ admin demo)' : ''}.`,
)
const pool = getPool()
await seedDemo(pool, { withAdmin })
console.log('Selesai.')
await pool.end()
