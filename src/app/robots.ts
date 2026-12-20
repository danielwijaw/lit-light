import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/landing/links'
import { isLandingOnly } from '@/lib/landing/mode'

/** Mode landing: semua boleh dirayapi (hanya satu halaman). Mode aplikasi: jalur privat/internal tidak diindeks. */
export default function robots(): MetadataRoute.Robots {
  if (isLandingOnly())
    return { rules: { userAgent: '*', allow: '/' }, sitemap: `${siteUrl()}/sitemap.xml` }
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/admin', '/api/', '/saya', '/tautan', '/ajukan/status'],
    },
  }
}
