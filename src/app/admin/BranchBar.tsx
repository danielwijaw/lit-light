import { isAllBranches } from '@/lib/auth/branch'
import type { Grant } from '@/lib/auth/permissions'
import type { BranchOption } from '@/lib/data/branches'
import { BranchSelect } from './BranchSelect'

/**
 * Pemilih cabang kerja di bilah atas semua halaman admin (bukan per halaman). Hanya tampil untuk Admin Gereja
 * dengan lebih dari satu cabang.
 */
export function BranchBar({
  grants,
  branches,
  current,
}: {
  grants: readonly Grant[]
  branches: BranchOption[]
  current: string
}) {
  if (!isAllBranches(grants) || branches.length < 2) return null
  return <BranchSelect branches={branches} current={current} />
}
