import { randomUUID } from 'node:crypto'
import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import type { BranchInput } from '@/lib/branches/schema'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'

export type BranchOption = { id: string; name: string }
export type BranchDetail = BranchOption & { address: string; mapsUrl: string }

// Mode mock: cabang demo + perubahan di memori (hilang saat server restart).
let mock: BranchDetail[] | null = null
const mockList = () =>
  (mock ??= DEMO_BRANCHES.map((b) => ({ id: b.id, name: b.name, address: '', mapsUrl: '' })))

/** Hanya untuk tes. */
export function resetMockBranches() {
  mock = null
}

/** Semua cabang gereja, tertua dulu, lengkap dengan lokasi. Bukan data pribadi. */
export async function listBranchDetails(): Promise<BranchDetail[]> {
  if (getEnv().USE_MOCK_DATA) return mockList().map((b) => ({ ...b }))
  const r = await getPool().query(
    'SELECT id, name, address, maps_url FROM branches ORDER BY created_at, id',
  )
  return r.rows.map((x) => ({
    id: String(x.id),
    name: String(x.name),
    address: String(x.address),
    mapsUrl: String(x.maps_url),
  }))
}

/** Semua cabang gereja, tertua dulu. */
export async function listBranches(): Promise<BranchOption[]> {
  return (await listBranchDetails()).map((b) => ({ id: b.id, name: b.name }))
}

/** Cabang selain yang utama (tertua, tampil di beranda): untuk "Cabang lain" di footer publik. */
export async function listOtherBranches(): Promise<BranchDetail[]> {
  return (await listBranchDetails()).slice(1)
}

export async function createBranch(input: BranchInput): Promise<string> {
  const id = randomUUID()
  if (getEnv().USE_MOCK_DATA) {
    mockList().push({ id, ...input })
    return id
  }
  await getPool().query(
    `INSERT INTO branches (id, church_id, name, address, maps_url)
     VALUES ($1, (SELECT id FROM churches ORDER BY created_at LIMIT 1), $2, $3, $4)`,
    [id, input.name, input.address, input.mapsUrl],
  )
  return id
}

export async function updateBranch(id: string, input: BranchInput): Promise<boolean> {
  if (getEnv().USE_MOCK_DATA) {
    const b = mockList().find((x) => x.id === id)
    if (!b) return false
    Object.assign(b, input)
    return true
  }
  const r = await getPool().query(
    'UPDATE branches SET name = $2, address = $3, maps_url = $4 WHERE id = $1 RETURNING id',
    [id, input.name, input.address, input.mapsUrl],
  )
  return r.rows.length > 0
}
