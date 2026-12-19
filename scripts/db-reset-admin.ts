// Pembungkus tipis; logikanya di src/lib/db/reset-admin.ts. Untuk Admin Gereja yang lupa sandi dan tak ada admin lain:
//   pnpm db:reset-admin [--pengguna <nama pengguna atau email>]
// Tanpa --pengguna dipakai Admin Gereja satu-satunya; bila ada beberapa, sebutkan siapa.
import { getPool } from '../src/lib/db/client.ts'
import { resetAdminPassword } from '../src/lib/db/reset-admin.ts'
import { getEnv } from '../src/lib/env.ts'

const i = process.argv.indexOf('--pengguna')
const identifier = i >= 0 ? process.argv[i + 1] : undefined
const { DATABASE_URL } = getEnv()
if (!DATABASE_URL) throw new Error('db:reset-admin butuh DATABASE_URL.')
const pool = getPool()
try {
  const result = await resetAdminPassword(pool, identifier)
  if (result.status === 'ok') {
    console.log(
      `Selesai. Kata sandi sementara (hanya tampil sekali, segera simpan): ${result.password}\nAdmin akan diminta menggantinya saat masuk, dan semua sesinya sudah diakhiri.`,
    )
  } else {
    const message = {
      not_found: 'Tidak ada Admin Gereja dengan nama pengguna atau email itu.',
      no_admin: 'Belum ada Admin Gereja di database ini. Gunakan db:init untuk instalasi baru.',
      ambiguous:
        'Ada beberapa Admin Gereja. Sebutkan siapa dengan --pengguna <nama pengguna atau email>.',
    }[result.status]
    console.error(message)
    process.exitCode = 1
  }
} finally {
  await pool.end()
}
