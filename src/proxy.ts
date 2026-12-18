import { getSessionCookie } from 'better-auth/cookies'
import { NextRequest, NextResponse } from 'next/server'
import { adminCsp } from '@/lib/security/headers'

const LOGIN_PATH = '/admin/masuk'
// Termasuk /admin/masuk/verifikasi: langkah kode MFA belum punya cookie sesi.
const isLoginPath = (p: string) => p === LOGIN_PATH || p.startsWith(`${LOGIN_PATH}/`)

/**
 * /admin: nonce CSP per-permintaan (halaman publik tetap statis & ter-cache) dan pengalihan optimistis
 * ke halaman masuk bila tidak ada cookie sesi. Keabsahan sesi tetap diperiksa di halaman (getSession).
 */
export function proxy(request: NextRequest) {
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

export const config = {
  matcher: [
    { source: '/admin/:path*', missing: [{ type: 'header', key: 'next-router-prefetch' }] },
  ],
}
