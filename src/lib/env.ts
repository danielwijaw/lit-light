import { z } from 'zod'

// Nilai rahasia hanya di server; NEXT_PUBLIC_* hanya untuk nilai non-rahasia (AGENTS.md §4).
const envSchema = z
  .object({
    // true = data fiktif di memori (demo/presentasi, tanpa database); false = Postgres sungguhan.
    USE_MOCK_DATA: z.stringbool().default(false),
    DATABASE_URL: z.url().optional(),
    BETTER_AUTH_SECRET: z.string().min(32),
    NEXT_PUBLIC_APP_URL: z.url(),
    // Login Google opsional; keduanya harus diisi bersama.
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  })
  .refine((e) => Boolean(e.GOOGLE_CLIENT_ID) === Boolean(e.GOOGLE_CLIENT_SECRET), {
    path: ['GOOGLE_CLIENT_ID'],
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

/** Dibaca saat dipakai (bukan saat build) agar `next build` tidak butuh secret. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env)
  return cached
}
