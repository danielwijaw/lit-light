import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'

export type BranchOption = { id: string; name: string }

/** Semua cabang gereja, tertua dulu. Nama cabang bukan data pribadi. */
export async function listBranches(): Promise<BranchOption[]> {
  if (getEnv().USE_MOCK_DATA) return DEMO_BRANCHES.map((b) => ({ id: b.id, name: b.name }))
  const r = await getPool().query('SELECT id, name FROM branches ORDER BY created_at, id')
  return r.rows.map((x) => ({ id: String(x.id), name: String(x.name) }))
}
