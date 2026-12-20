import { z } from 'zod'

/**
 * Penukar situs (docs/landing.md §9). `LANDING_ONLY=true` → hanya landing page promo; selain itu aplikasi gereja.
 * Dibaca langsung dari env (bukan getEnv) karena mode landing sengaja tidak butuh secret/database.
 * Harus sama saat build dan saat jalan.
 */
const flag = z.stringbool().catch(false)

export function isLandingOnly(env: Record<string, string | undefined> = process.env): boolean {
  return flag.parse(env.LANDING_ONLY)
}

export type LandingRoute = { kind: 'pass' } | { kind: 'rewrite'; to: string } | { kind: 'notfound' }

export const LANDING_PATH = '/landing'
const LANDING_OG = `${LANDING_PATH}/opengraph-image`

const isLandingPath = (p: string) => p === LANDING_PATH || p.startsWith(`${LANDING_PATH}/`)

/**
 * Menentukan nasib sebuah jalur. Aset berekstensi (ikon, manifest, robots, sitemap) tidak pernah sampai ke sini
 * (matcher proxy mengecualikannya).
 * - Mode landing: `/` → halaman landing, kartu OG-nya lolos, SEMUA jalur lain 404 (termasuk /admin dan /api).
 * - Mode aplikasi: `/landing...` 404 (tidak ada dua beranda yang bersaing), selain itu lolos.
 */
export function resolveLandingRoute(path: string, landingOnly: boolean): LandingRoute {
  if (!landingOnly) return isLandingPath(path) ? { kind: 'notfound' } : { kind: 'pass' }
  if (path === '/') return { kind: 'rewrite', to: LANDING_PATH }
  if (path.startsWith(LANDING_OG)) return { kind: 'pass' }
  return { kind: 'notfound' }
}
