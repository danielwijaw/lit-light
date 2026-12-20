import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/landing/links'
import { isLandingOnly } from '@/lib/landing/mode'

/** Mode landing: semua boleh dirayapi (hanya satu halaman). Mode aplikasi: jalur privat/internal tidak diindeks. */
export default function robots(): MetadataRoute.Robots {
  if (isLandingOnly())
    return { rules: { userAgent: '*', allow: '/' }, sitemap: `${siteUrl()}/sitemap.xml` }
  // Situs demo (data fiktif) tidak perlu muncul di pencarian.
  if (/^(?:true|1|yes)$/i.test(process.env.USE_MOCK_DATA?.trim() ?? ''))
    return { rules: { userAgent: '*', disallow: '/' } }
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api/', '/saya', '/tautan', '/ajukan/status'],
    },
  }
}
