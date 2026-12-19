'use client'

import { useEffect } from 'react'

/** Mendaftarkan service worker (cache offline halaman publik + push) untuk semua pengunjung, tanpa izin apa pun. */
export function RegisterServiceWorker() {
  useEffect(() => {
    if ('serviceWorker' in navigator)
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .catch(() => {})
  }, [])
  return null
}
