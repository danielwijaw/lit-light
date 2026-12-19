// Pembungkus tipis; logikanya di src/lib/db/init.ts. Instalasi baru (bukan demo):
//   pnpm db:init --gereja "GKI Contoh" --nama "Budi" --email budi@gereja.example [--cabang "Pusat"]
import { getPool } from '../src/lib/db/client.ts'
import { initChurch } from '../src/lib/db/init.ts'
import { getEnv } from '../src/lib/env.ts'

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : undefined
}
const { DATABASE_URL } = getEnv()
if (!DATABASE_URL) throw new Error('db:init butuh DATABASE_URL.')
const pool = getPool()
try {
  const result = await initChurch(pool, {
    churchName: arg('gereja') ?? '',
    adminName: arg('nama') ?? '',
    adminEmail: arg('email') ?? '',
    ...(arg('cabang') ? { branchName: arg('cabang') } : {}),
  })
  if (result.status === 'exists') {
    console.error(
      'Sudah ada gereja di database ini; db:init hanya untuk instalasi baru. Tidak ada yang diubah.',
    )
    process.exitCode = 1
  } else {
    console.log(
      `Selesai. Masuk di /admin/masuk dengan email tadi.\nKata sandi sementara (hanya tampil sekali, segera simpan): ${result.password}\nAnda akan diminta menggantinya saat masuk pertama.`,
    )
    console.log('Lalu aktifkan MFA di /admin/keamanan.')
  }
} finally {
  await pool.end()
}
