import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { DEMO_WELCOME } from '@/lib/mock/fixtures'
import { DEFAULT_WELCOME, welcomeSchema, type Welcome } from '@/lib/guests/welcome'

/** Jawaban halaman "Pertama kali datang": isian gereja, atau bawaan bila belum diisi/rusak. */
export async function getWelcome(): Promise<Welcome> {
  if (getEnv().USE_MOCK_DATA) return { ...DEFAULT_WELCOME, ...DEMO_WELCOME }
  const r = await getPool().query(
    'SELECT content FROM church_welcome ORDER BY updated_at DESC LIMIT 1',
  )
  const parsed = welcomeSchema.safeParse({ ...DEFAULT_WELCOME, ...(r.rows[0]?.content ?? {}) })
  return parsed.success ? parsed.data : DEFAULT_WELCOME
}
