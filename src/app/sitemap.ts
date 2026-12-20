import type { MetadataRoute } from 'next'
import { siteUrl } from '@/lib/landing/links'
import { isLandingOnly } from '@/lib/landing/mode'

/** Hanya mode landing punya satu URL yang pasti; mode aplikasi tidak menebak alamat situs gereja. */
export default function sitemap(): MetadataRoute.Sitemap {
  return isLandingOnly() ? [{ url: siteUrl() }] : []
}
