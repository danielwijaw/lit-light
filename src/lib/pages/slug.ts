import { z } from 'zod'

// Rute statis dan prefiks internal tidak boleh dipakai halaman (rute publik `/<slug>`).
export const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'kalender',
  'tayang',
  'pertama-kali',
  'c',
  'icon',
  'favicon',
  'robots',
  'sitemap',
  'manifest',
  'sw',
  'masuk',
  'keluar',
  'warta',
  'renungan',
  'doa',
  'pengumuman',
  'khotbah',
  'offline',
  'landing',
  'tautan',
  'ajukan',
  'warta',
  'saya',
  'notifikasi',
  'layanan',
  'keuangan',
  'persembahan',
  'privasi',
])

export const slugSchema = z
  .string()
  .trim()
  .min(1)
  .max(40)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'huruf kecil, angka, dan tanda hubung')
  .refine((s) => !RESERVED_SLUGS.has(s) && !s.startsWith('_'), 'alamat ini dipakai sistem')

/** "Tentang Kami!" → "tentang-kami" (untuk usulan alamat). */
export function slugify(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '')
}
