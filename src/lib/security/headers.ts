// Satu-satunya tempat header keamanan & CSP (AGENTS.md §4). Pelonggaran dicatat di docs/security.md §8.

export type Header = { key: string; value: string }

const toPolicy = (directives: string[]) => directives.join('; ')

/**
 * Halaman publik di-cache (D-18), jadi tidak bisa memakai nonce per-permintaan.
 * Konsekuensi: script/style inline diizinkan di sini saja (lihat security.md §8, F-01).
 */
export function publicCsp(isDev: boolean): string {
  return toPolicy([
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ])
}

/**
 * Hash skrip inline statis dari shell PPR (penanda waktu bawaan React: `requestAnimationFrame(...)`). Shell statis
 * dibuat saat build sehingga tak bisa membawa nonce; isinya tetap, jadi cukup di-hash.
 */
const PPR_SHELL_SCRIPT_HASH = "'sha256-7mu4H06fwDCjmnxxr/xNHyuQC6pLTHr4M2E4jXw5WZs='"

/**
 * Area pengurus: nonce + hash tanpa 'unsafe-inline'. Tanpa 'strict-dynamic': shell PPR statis memuat <script src>
 * tanpa nonce, yang dengan strict-dynamic diblokir (JS pengurus mati, security.md F-03); 'self' cukup karena
 * skrip hanya dari origin kita.
 */
export function adminCsp(nonce: string, isDev: boolean): string {
  return toPolicy([
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' ${PPR_SHELL_SCRIPT_HASH}${isDev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    'upgrade-insecure-requests',
  ])
}

export const baseSecurityHeaders: Header[] = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
]

/** Aturan `headers()` next.config: CSP statis untuk semua rute kecuali /admin (ditangani proxy). */
export function nextHeaderRules(isDev: boolean) {
  return [
    {
      source: '/:path*',
      headers: baseSecurityHeaders,
    },
    {
      source: '/((?!admin).*)',
      headers: [{ key: 'Content-Security-Policy', value: publicCsp(isDev) }],
    },
  ]
}
