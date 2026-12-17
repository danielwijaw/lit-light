import { inputClass } from '@/blocks/fields'
import { ARCHIVE_REASON_LABELS, ARCHIVE_REASONS, type ArchiveReason } from '@/lib/members/schema'
import { archiveMemberAction, restoreMemberAction } from './archive-actions'

/** Arsip: jemaat yang pindah/keluar/meninggal keluar dari daftar aktif tanpa menghapus data. Pemegang `member.write`. */
export function ArchiveSection({
  memberId,
  archive,
  today,
}: {
  memberId: string
  archive: { on: string; reason: ArchiveReason } | null
  today: string
}) {
  return (
    <section id="arsip" aria-labelledby="arsip-h" className="flex flex-col gap-3">
      <h2 id="arsip-h" className="text-xl font-semibold">
        Arsip
      </h2>
      {archive ? (
        <form action={restoreMemberAction} className="flex flex-col gap-3">
          <input type="hidden" name="memberId" value={memberId} />
          <p role="note" className="rounded-xl bg-accent/20 p-4">
            Diarsipkan: {ARCHIVE_REASON_LABELS[archive.reason]} ({archive.on}). Jemaat ini tidak
            muncul di daftar aktif dan laporan. Pulihkan dulu bila datanya perlu diubah.
          </p>
          <button
            type="submit"
            className="min-h-12 self-start rounded-xl border border-primary px-8"
          >
            Pulihkan ke daftar aktif
          </button>
        </form>
      ) : (
        <form action={archiveMemberAction} className="flex flex-col gap-3">
          <input type="hidden" name="memberId" value={memberId} />
          <p>
            Untuk jemaat yang pindah, tidak lagi bergabung, atau meninggal. Data tidak dihapus dan
            bisa dipulihkan.
          </p>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Alasan</span>
            <select name="reason" className={inputClass} defaultValue="pindah">
              {ARCHIVE_REASONS.map((r) => (
                <option key={r} value={r}>
                  {ARCHIVE_REASON_LABELS[r]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-semibold">Tanggal</span>
            <input type="date" name="on" required defaultValue={today} className={inputClass} />
          </label>
          <button
            type="submit"
            className="min-h-12 self-start rounded-xl border border-primary px-8"
          >
            Arsipkan
          </button>
        </form>
      )}
    </section>
  )
}
