import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/landing/links'

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: siteUrl() }]
}
