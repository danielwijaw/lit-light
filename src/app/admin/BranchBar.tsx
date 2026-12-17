import { inputClass } from '@/blocks/fields'
import { isAllBranches } from '@/lib/auth/branch'
import type { Grant } from '@/lib/auth/permissions'
import type { BranchOption } from '@/lib/data/branches'
import { selectBranchAction } from './cabang-actions'

/** Pemilih cabang kerja. Hanya tampil untuk Admin Gereja dengan lebih dari satu cabang (`branches` dimuat pemanggil). */
export function BranchBar({
  grants,
  branches,
  current,
  back,
}: {
  grants: readonly Grant[]
  branches: BranchOption[]
  current: string
  back: string
}) {
  if (!isAllBranches(grants) || branches.length < 2) return null
  return (
    <form action={selectBranchAction} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="kembali" value={back} />
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Cabang yang dikelola</span>
        <select name="cabang" defaultValue={current} className={inputClass}>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className="min-h-12 rounded-xl border border-primary px-6">
        Pindah cabang
      </button>
    </form>
  )
}
