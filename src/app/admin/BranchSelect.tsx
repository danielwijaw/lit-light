'use client'

import { usePathname } from 'next/navigation'
import { Icon } from '@/components/admin/icons'
import type { BranchOption } from '@/lib/data/branches'
import { selectBranchAction } from './cabang-actions'

/** Pilihan cabang kerja; setelah pindah, kembali ke halaman yang sedang dibuka. */
export function BranchSelect({ branches, current }: { branches: BranchOption[]; current: string }) {
  const pathname = usePathname()
  return (
    <form action={selectBranchAction} className="flex items-center gap-2">
      <input type="hidden" name="kembali" value={pathname} />
      <label className="flex items-center gap-2">
        <Icon name="building" size={18} />
        <span className="sr-only">Cabang yang dikelola</span>
        <select
          name="cabang"
          defaultValue={current}
          className="min-w-0 max-w-[8.5rem] !min-h-10 sm:max-w-[11rem]"
        >
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        className="press-sm min-h-[40px] rounded-lg border border-line px-3 font-semibold hover:bg-card"
      >
        Pindah
      </button>
    </form>
  )
}
