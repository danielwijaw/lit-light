import type { MetadataRoute } from 'next'

// Statis (tanpa database) agar bisa dibangun tanpa secret. Warna = preset bawaan Pelita (lib/theme/presets).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Lit Light',
    short_name: 'Lit Light',
    description: 'Pelita kecil untuk gereja kecil: jadwal ibadah, renungan, dan pengumuman.',
    lang: 'id',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#FBF7F0',
    theme_color: '#7A4A28',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
