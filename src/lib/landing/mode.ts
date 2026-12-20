import { z } from 'zod'

/**
 * Penukar situs (docs/landing.md §9). `LANDING_ONLY=true` → hanya landing page promo; selain itu aplikasi gereja.
 * Dibaca langsung dari env (bukan getEnv): saat jalan mode landing tidak memakai secret/database. Saat BUILD, `next build`
 * tetap meng-prerender rute aplikasi, jadi BETTER_AUTH_SECRET perlu ada (nilai apa saja). Harus sama saat build dan jalan.
 */
const flag = z.stringbool().catch(false)

export function isLandingOnly(env: Record<string, string | undefined> = process.env): boolean {
  return flag.parse(env.LANDING_ONLY?.trim())
}

export type LandingRoute = { kind: 'pass' } | { kind: 'rewrite'; to: string } | { kind: 'notfound' }

export const LANDING_PATH = '/landing'
// Next menambahkan hash ke URL gambar OG dinamis (`/landing/opengraph-image-<hash>`).
const LANDING_OG = /^\/landing\/opengraph-image(?:-[a-z0-9]+)?$/

const isLandingPath = (p: string) => p === LANDING_PATH || p.startsWith(`${LANDING_PATH}/`)

/**
 * Menentukan nasib sebuah jalur. Berkas statis yang disebut persis di matcher proxy (ikon, manifest, robots, sitemap, sw.js, gambar landing)
 * tidak pernah sampai ke sini.
 * - Mode landing: `/` → halaman landing, kartu OG-nya lolos, SEMUA jalur lain 404 (termasuk /admin dan /api).
 * - Mode aplikasi: `/landing...` 404 (tidak ada dua beranda yang bersaing), selain itu lolos.
 */
export function resolveLandingRoute(path: string, landingOnly: boolean): LandingRoute {
  if (!landingOnly) return isLandingPath(path) ? { kind: 'notfound' } : { kind: 'pass' }
  if (path === '/') return { kind: 'rewrite', to: LANDING_PATH }
  if (LANDING_OG.test(path)) return { kind: 'pass' }
  return { kind: 'notfound' }
}
