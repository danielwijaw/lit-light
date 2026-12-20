import { getSessionCookie } from 'better-auth/cookies'
import { NextRequest, NextResponse } from 'next/server'
import { isLandingOnly, resolveLandingRoute } from '@/lib/landing/mode'
import { adminCsp } from '@/lib/security/headers'

const LOGIN_PATH = '/admin/masuk'
// Termasuk /admin/masuk/verifikasi: langkah kode MFA belum punya cookie sesi.
const isLoginPath = (p: string) => p === LOGIN_PATH || p.startsWith(`${LOGIN_PATH}/`)

const NOT_FOUND = { kind: 'notfound' } as const

function decodePath(p: string): string | null {
  try {
    return decodeURIComponent(p)
  } catch {
    return null
  }
}

const isAdminPath = (p: string) => p === '/admin' || p.startsWith('/admin/')

/**
 * Penukar landing (docs/landing.md §9): bila `LANDING_ONLY` menyala, hanya landing yang hidup dan semua jalur lain 404;
 * bila mati, `/landing` 404. Lalu untuk /admin: nonce CSP per-permintaan (halaman publik tetap statis & ter-cache) dan pengalihan optimistis
 * ke halaman masuk bila tidak ada cookie sesi. Keabsahan sesi tetap diperiksa di halaman (getSession).
 */
export function proxy(request: NextRequest) {
  // Next merutekan jalur yang sudah didekode (`/%61dmin` = `/admin`); jalur rusak tidak pernah valid.
  const path = decodePath(request.nextUrl.pathname)
  // Ditulis ulang ke halaman yang memanggil notFound(): status 404 sungguhan, tampilan dari app/not-found.tsx
  // (papan nomor lagu di mode landing; 404 aplikasi di mode aplikasi, tempat `/landing` tak boleh ada) tanpa mencari halaman di DB.
  const route = path === null ? NOT_FOUND : resolveLandingRoute(path, isLandingOnly())
  if (path === null || route.kind === 'notfound')
    return NextResponse.rewrite(new URL('/landing/tidak-ditemukan', request.url))
  if (route.kind === 'rewrite') return NextResponse.rewrite(new URL(route.to, request.url))

  // Selain /admin tidak ada yang dilakukan; permintaan prefetch /admin juga dibiarkan (dulu dikecualikan lewat matcher).
  if (!isAdminPath(path) || request.headers.has('next-router-prefetch')) return NextResponse.next()

  if (!isLoginPath(path) && !getSessionCookie(request)) {
    const redirect = NextResponse.redirect(new URL(LOGIN_PATH, request.url))
    redirect.headers.set('Cache-Control', 'private, no-store')
    return redirect
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString('base64')
  const csp = adminCsp(nonce, process.env.NODE_ENV === 'development')

  const requestHeaders = new Headers(request.headers)
  requestHeaders.set('x-nonce', nonce)
  requestHeaders.set('Content-Security-Policy', csp)

  const response = NextResponse.next({ request: { headers: requestHeaders } })
  response.headers.set('Content-Security-Policy', csp)
  response.headers.set('Cache-Control', 'private, no-store')
  return response
}

// Semua jalur kecuali `_next/` dan berkas statis yang disebut persis di bawah (ikon, manifest, robots, sitemap, sw.js, gambar landing).
// Sengaja TIDAK memakai daftar ekstensi: `/apa-saja.png` atau `/x.js` harus tetap lewat sini agar mode landing 404 dengan benar.
// Next mewajibkan matcher berupa string literal (tanpa template/variabel).
export const config = {
  matcher: [
    '/((?!_next/|(?:apple-touch-icon\\.png|icon-192\\.png|icon-512\\.png|icon\\.svg|sw\\.js|robots\\.txt|sitemap\\.xml|manifest\\.webmanifest|landing/[a-z0-9-]+\\.webp)$).*)',
  ],
}
