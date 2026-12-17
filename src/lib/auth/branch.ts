import { cookies } from 'next/headers'
import { listBranches } from '@/lib/data/branches'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import type { Grant } from './permissions'

export const BRANCH_COOKIE = 'll_cabang'

/** Admin Gereja memegang grant lintas cabang (`branchId` kosong). */
export const isAllBranches = (grants: readonly Grant[]) => grants.some((g) => g.branchId === null)

/**
 * Cabang yang sedang dikelola pengguna di layar "satu cabang": Admin Gereja (lintas cabang) → cabang yang dipilih
 * lewat pemilih cabang (cookie; nilai yang bukan cabang nyata diabaikan) atau cabang utama; peran lain → cabang
 * grant-nya. Otorisasi tetap lewat `can()` per aksi.
 */
export async function managedBranchId(grants: readonly Grant[]): Promise<string | null> {
  if (isAllBranches(grants)) {
    const chosen = (await cookies()).get(BRANCH_COOKIE)?.value
    if (chosen && (await listBranches()).some((b) => b.id === chosen)) return chosen
    return getPrimaryBranchId()
  }
  return grants.find((g) => g.branchId !== null)?.branchId ?? null
}
