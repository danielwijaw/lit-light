import { getPrimaryBranchId } from '@/lib/data/weeks'
import type { Grant } from './permissions'

/**
 * Cabang yang dikelola pengguna di layar "satu cabang" (mis. Siapkan Minggu): Admin Gereja (lintas
 * cabang) → cabang utama; peran lain → cabang grant-nya. Otorisasi tetap lewat `can()` per aksi.
 */
export async function managedBranchId(grants: readonly Grant[]): Promise<string | null> {
  if (grants.some((g) => g.branchId === null)) return getPrimaryBranchId()
  return grants.find((g) => g.branchId !== null)?.branchId ?? null
}
