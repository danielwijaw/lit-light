import { BTN_SECONDARY } from '@/components/ui'
import { inputClass } from '@/blocks/fields'
import type { BranchOption } from '@/lib/data/branches'
import type { BranchMembership } from '@/lib/data/members'
import { BRANCH_STATUS_LABELS, BRANCH_STATUSES } from '@/lib/members/schema'
import { joinBranchAction, transferMemberAction } from './cross-branch-actions'

/** Keanggotaan lintas cabang. Hanya untuk Admin Gereja (satu-satunya yang melihat cabang lain). */
export function CrossBranch({
  memberId,
  branches,
  memberships,
  targets,
  today,
}: {
  memberId: string
  branches: BranchOption[]
  memberships: BranchMembership[]
  /** Cabang tujuan yang boleh dipilih (sudah disaring pemanggil). */
  targets: BranchOption[]
  today: string
}) {
  const name = (id: string) => branches.find((b) => b.id === id)?.name ?? 'Cabang'
  return (
    <section
      id="cabang"
      aria-labelledby="cabang-h"
      className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm"
    >
      <h2 id="cabang-h" className="text-px19 font-extrabold">
        Cabang
      </h2>
      <ul className="flex flex-col gap-1">
        {memberships.map((m) => (
          <li key={m.branchId}>
            {name(m.branchId)} — {BRANCH_STATUS_LABELS[m.status]}
            {m.archived && ' (diarsipkan)'}
          </li>
        ))}
      </ul>
      {targets.length > 0 && (
        <>
          <form
            action={joinBranchAction}
            className="flex flex-col gap-3 rounded-2xl border border-line bg-surface shadow-sm p-5"
          >
            <input type="hidden" name="memberId" value={memberId} />
            <h3 className="text-lg font-semibold">Daftarkan juga di cabang lain</h3>
            <label className="flex flex-col gap-1">
              <span className="font-semibold">Cabang</span>
              <select name="to" className={inputClass}>
                {targets.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold">Status di cabang itu</span>
              <select name="status" defaultValue="simpatisan" className={inputClass}>
                {BRANCH_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {BRANCH_STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className={`${BTN_SECONDARY} self-start`}>
              Daftarkan
            </button>
          </form>
          <form
            action={transferMemberAction}
            className="flex flex-col gap-3 rounded-2xl border border-line bg-surface shadow-sm p-5"
          >
            <input type="hidden" name="memberId" value={memberId} />
            <h3 className="text-lg font-semibold">Pindahkan ke cabang lain</h3>
            <p>
              Diarsipkan di cabang ini (pindah) dan aktif sebagai pindahan di cabang tujuan. Data
              keluarga dan persetujuan ikut.
            </p>
            <label className="flex flex-col gap-1">
              <span className="font-semibold">Cabang tujuan</span>
              <select name="to" className={inputClass}>
                {targets.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-semibold">Tanggal pindah</span>
              <input type="date" name="on" required defaultValue={today} className={inputClass} />
            </label>
            <button type="submit" className={`${BTN_SECONDARY} self-start`}>
              Pindahkan
            </button>
          </form>
        </>
      )}
    </section>
  )
}
