import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { DEMO_WELCOME } from '@/lib/mock/fixtures'
import { DEFAULT_WELCOME, welcomeSchema, type Welcome } from '@/lib/guests/welcome'

// Mode mock: perubahan di memori (hilang saat server restart).
let mockSaved: Welcome | null = null

/** Hanya untuk tes. */
export function resetMockWelcome() {
  mockSaved = null
}

/** Jawaban halaman "Pertama kali datang": isian gereja, atau bawaan bila belum diisi/rusak. */
export async function getWelcome(): Promise<Welcome> {
  if (getEnv().USE_MOCK_DATA) return mockSaved ?? { ...DEFAULT_WELCOME, ...DEMO_WELCOME }
  const r = await getPool().query(
    'SELECT content FROM church_welcome ORDER BY updated_at DESC LIMIT 1',
  )
  const parsed = welcomeSchema.safeParse({ ...DEFAULT_WELCOME, ...(r.rows[0]?.content ?? {}) })
  return parsed.success ? parsed.data : DEFAULT_WELCOME
}

/** Simpan isian sambutan gereja (satu baris per gereja). Pemanggil wajib sudah memeriksa izin. */
export async function saveWelcome(w: Welcome): Promise<void> {
  if (getEnv().USE_MOCK_DATA) {
    mockSaved = w
    return
  }
  await getPool().query(
    `INSERT INTO church_welcome (church_id, content)
     SELECT id, $1::jsonb FROM churches ORDER BY created_at LIMIT 1
     ON CONFLICT (church_id) DO UPDATE SET content = EXCLUDED.content, updated_at = now()`,
    [JSON.stringify(w)],
  )
}
