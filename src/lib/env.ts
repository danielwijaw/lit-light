import { z } from 'zod'

// Nilai rahasia hanya di server; NEXT_PUBLIC_* hanya untuk nilai non-rahasia (AGENTS.md §4).
// LANDING_ONLY (docs/landing.md) sengaja TIDAK di skema ini: dibaca langsung oleh src/lib/landing/mode.ts
// karena mode landing tak butuh secret/database dan tidak memanggil getEnv.
const envSchema = z
  .object({
    // true = data fiktif di memori (demo/presentasi, tanpa database); false = Postgres sungguhan.
    USE_MOCK_DATA: z.stringbool().default(false),
    // true = deployment demo publik: halaman masuk menampilkan akun demo dan cron /api/cron/demo-reset boleh
    // mengosongkan lalu mengisi ulang database (HANYA untuk database demo, jangan pernah di data asli).
    DEMO_MODE: z.stringbool().optional(),
    DATABASE_URL: z.url().optional(),
    BETTER_AUTH_SECRET: z.string().min(32),
    NEXT_PUBLIC_APP_URL: z.url(),
    // Login Google opsional; keduanya harus diisi bersama.
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
    // Web Push (opsional; tanpa ini fitur notifikasi mati). Kunci: `pnpm exec web-push generate-vapid-keys`.
    NEXT_PUBLIC_VAPID_PUBLIC_KEY: z.string().min(1).optional(),
    VAPID_PRIVATE_KEY: z.string().min(1).optional(),
    // Kontak untuk push service: `mailto:` atau https. Bawaan: NEXT_PUBLIC_APP_URL.
    VAPID_SUBJECT: z.string().min(1).optional(),
    // Rahasia pemanggil cron (header Authorization: Bearer ...).
    CRON_SECRET: z.string().min(32).optional(),
    // Penyimpanan berkas Vercel Blob (logo, foto). Tanpa ini unggah gambar ditolak (kecuali mode demo).
    BLOB_READ_WRITE_TOKEN: z.string().min(1).optional(),
    // Alternatif self-hosted: folder penyimpanan berkas di disk (Docker: volume). Dipakai bila token Blob kosong.
    STORAGE_DIR: z.string().min(1).optional(),
  })
  .refine((e) => Boolean(e.GOOGLE_CLIENT_ID) === Boolean(e.GOOGLE_CLIENT_SECRET), {
    path: ['GOOGLE_CLIENT_ID'],
  })
  .refine((e) => Boolean(e.NEXT_PUBLIC_VAPID_PUBLIC_KEY) === Boolean(e.VAPID_PRIVATE_KEY), {
    path: ['VAPID_PRIVATE_KEY'],
  })
  .refine((e) => e.USE_MOCK_DATA || Boolean(e.DATABASE_URL), { path: ['DATABASE_URL'] })

export type Env = z.infer<typeof envSchema>

/** Memvalidasi env; pesan error hanya memuat nama variabel, tidak pernah nilainya. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  // Nilai kosong (mis. `KEY=` di .env.local) dianggap tidak diisi.
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== ''))
  const result = envSchema.safeParse(cleaned)
  if (!result.success) {
    const keys = [...new Set(result.error.issues.map((i) => String(i.path[0])))]
    throw new Error(`Konfigurasi environment tidak valid: ${keys.join(', ')}`)
  }
  return result.data
}

let cached: Env | undefined

/** Dibaca saat dipakai. Catatan: `next build` meng-prerender rute yang memanggil ini, jadi secret (placeholder pun) tetap perlu saat build. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env)
  return cached
}
