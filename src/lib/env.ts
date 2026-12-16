import { z } from 'zod'

// Nilai rahasia hanya di server; NEXT_PUBLIC_* hanya untuk nilai non-rahasia (AGENTS.md §4).
const envSchema = z
  .object({
    DATABASE_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    NEXT_PUBLIC_APP_URL: z.url(),
    // Login Google opsional; keduanya harus diisi bersama.
    GOOGLE_CLIENT_ID: z.string().min(1).optional(),
    GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  })
  .refine((e) => Boolean(e.GOOGLE_CLIENT_ID) === Boolean(e.GOOGLE_CLIENT_SECRET), {
    path: ['GOOGLE_CLIENT_ID'],
  })

export type Env = z.infer<typeof envSchema>

/** Memvalidasi env; pesan error hanya memuat nama variabel, tidak pernah nilainya. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source)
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
