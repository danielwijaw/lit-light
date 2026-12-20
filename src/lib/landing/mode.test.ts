import { describe, expect, it } from 'vitest'
import { isLandingOnly, resolveLandingRoute } from './mode'
import { sendToPastorUrl, siteUrl } from './links'

describe('isLandingOnly', () => {
  it('true/1/yes menyalakan; kosong, salah, dan tak diisi = aplikasi', () => {
    for (const v of ['true', '1', 'yes', 'TRUE', ' true', 'true '])
      expect(isLandingOnly({ LANDING_ONLY: v })).toBe(true)
    for (const v of ['false', '0', '', 'entah', undefined])
      expect(isLandingOnly({ LANDING_ONLY: v })).toBe(false)
  })
  it('bawaan membaca process.env', () => {
    expect(isLandingOnly()).toBe(false)
  })
})

describe('resolveLandingRoute: mode landing', () => {
  it('/ dialihkan ke halaman landing, kartu OG-nya lolos', () => {
    expect(resolveLandingRoute('/', true)).toEqual({ kind: 'rewrite', to: '/landing' })
    expect(resolveLandingRoute('/landing/opengraph-image', true)).toEqual({ kind: 'pass' })
    expect(resolveLandingRoute('/landing/opengraph-image-ab12', true)).toEqual({ kind: 'pass' })
    expect(resolveLandingRoute('/landing/opengraph-imageX', true)).toEqual({ kind: 'notfound' })
  })
  it('semua jalur lain 404, termasuk admin, api, cron, dan /landing langsung', () => {
    for (const p of [
      '/admin',
      '/admin/masuk',
      '/warta',
      '/api/cron/harian',
      '/landing',
      '/x/y',
      '/media/abc',
    ])
      expect(resolveLandingRoute(p, true)).toEqual({ kind: 'notfound' })
  })
})

describe('resolveLandingRoute: mode aplikasi', () => {
  it('/landing dan turunannya 404 (tidak ada dua beranda)', () => {
    for (const p of ['/landing', '/landing/opengraph-image', '/landing/apa'])
      expect(resolveLandingRoute(p, false)).toEqual({ kind: 'notfound' })
  })
  it('jalur lain lolos, termasuk yang mirip nama', () => {
    for (const p of ['/', '/admin', '/warta', '/landingku', '/api/cron/harian'])
      expect(resolveLandingRoute(p, false)).toEqual({ kind: 'pass' })
  })
})

describe('tautan landing', () => {
  it('siteUrl memakai NEXT_PUBLIC_APP_URL tanpa garis miring akhir, atau pengisi sementara', () => {
    expect(siteUrl({ NEXT_PUBLIC_APP_URL: 'https://x.id/' })).toBe('https://x.id')
    expect(siteUrl({})).toMatch(/^https:\/\//)
    expect(typeof siteUrl()).toBe('string')
  })
  it('Kirim ke Pendeta: wa.me tanpa nomor, teks memuat tautan situs', () => {
    const u = sendToPastorUrl('https://x.id')
    expect(u.startsWith('https://wa.me/?text=')).toBe(true)
    expect(decodeURIComponent(u)).toContain('https://x.id')
  })
})
