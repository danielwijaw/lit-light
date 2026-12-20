import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/landing/links'
import { isLandingOnly } from '@/lib/landing/mode'

/** Mode landing: semua boleh dirayapi (hanya satu halaman). Mode aplikasi: jalur privat/internal tidak diindeks. */
export default function robots(): MetadataRoute.Robots {
  const disallow = isLandingOnly() ? [] : ['/admin', '/api/', '/saya', '/tautan', '/ajukan/status']
  return {
    rules: { userAgent: '*', allow: '/', ...(disallow.length ? { disallow } : {}) },
    sitemap: `${siteUrl()}/sitemap.xml`,
  }
}
