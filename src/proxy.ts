import { getSessionCookie } from 'better-auth/cookies'
import { NextRequest, NextResponse } from 'next/server'
import { isLandingOnly, resolveLandingRoute } from '@/lib/landing/mode'
import { adminCsp } from '@/lib/security/headers'

const LOGIN_PATH = '/admin/masuk'
// Termasuk /admin/masuk/verifikasi: langkah kode MFA belum punya cookie sesi.
const isLoginPath = (p: string) => p === LOGIN_PATH || p.startsWith(`${LOGIN_PATH}/`)

const isAdminPath = (p: string) => p === '/admin' || p.startsWith('/admin/')

/**
 * Penukar landing (docs/landing.md §9): bila `LANDING_ONLY` menyala, hanya landing yang hidup dan semua jalur lain 404;
 * bila mati, `/landing` 404. Lalu untuk /admin: nonce CSP per-permintaan (halaman publik tetap statis & ter-cache) dan pengalihan optimistis
 * ke halaman masuk bila tidak ada cookie sesi. Keabsahan sesi tetap diperiksa di halaman (getSession).
 */
export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname
  const route = resolveLandingRoute(path, isLandingOnly())
  if (route.kind === 'rewrite') return NextResponse.rewrite(new URL(route.to, request.url))
  // 404 sungguhan (status dipaksa) dengan halaman 404 yang sesuai mode: halaman papan nomor lagu di mode landing,
  // 404 aplikasi di mode aplikasi (`/landing` tak boleh ada di sana).
  if (route.kind === 'notfound')
    return NextResponse.rewrite(
      new URL(
        isLandingOnly() ? '/landing/tidak-ditemukan' : '/halaman-tidak-ditemukan',
        request.url,
      ),
      { status: 404 },
    )

  // Selain /admin tidak ada yang dilakukan; permintaan prefetch /admin juga dibiarkan (dulu dikecualikan lewat matcher).
  if (!isAdminPath(path) || request.headers.has('next-router-prefetch')) return NextResponse.next()

  if (!isLoginPath(request.nextUrl.pathname) && !getSessionCookie(request)) {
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

// Semua jalur kecuali internal Next dan berkas statis berekstensi umum (ikon, gambar, manifest, robots, sitemap, js/css, font).
// Jalur berekstensi lain (mis. /xmlrpc.php) tetap lewat sini supaya di mode landing ikut 404.
export const config = {
  matcher: [
    '/((?!_next/|.*\\.(?:svg|png|jpe?g|webp|avif|gif|ico|txt|xml|webmanifest|js|css|woff2?|map)$).*)',
  ],
}
