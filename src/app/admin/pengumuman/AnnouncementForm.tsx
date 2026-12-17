import { inputClass } from '@/blocks/fields'
import { type Announcement, KIND_LABELS, KINDS, STATUS_LABELS } from '@/lib/announcements/schema'
import { saveAnnouncementAction } from './actions'

/** Formulir pengumuman/kabar jemaat. Cakupan hanya ditanyakan saat baru, dan hanya untuk yang boleh seluruh gereja. */
export function AnnouncementForm({
  announcement,
  today,
  churchWide,
}: {
  announcement?: Announcement
  today: string
  churchWide: boolean
}) {
  const a = announcement
  return (
    <form action={saveAnnouncementAction} className="flex flex-col gap-4">
      {a && <input type="hidden" name="id" value={a.id} />}
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Jenis</span>
        <select name="kind" defaultValue={a?.kind ?? 'umum'} className={inputClass}>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABELS[k]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Judul</span>
        <input
          name="title"
          required
          maxLength={120}
          defaultValue={a?.title}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Isi singkat</span>
        <textarea
          name="body"
          maxLength={600}
          rows={4}
          defaultValue={a?.body}
          className={inputClass}
        />
        <span className="text-sm">
          Untuk dukacita: nama, jadwal penghiburan/pemakaman. Jangan tulis penyebab kematian atau
          kondisi kesehatan.
        </span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Tampil mulai</span>
        <input
          type="date"
          name="startsOn"
          required
          defaultValue={a?.startsOn ?? today}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Tampil sampai</span>
        <input
          type="date"
          name="endsOn"
          required
          defaultValue={a?.endsOn ?? today}
          className={inputClass}
        />
      </label>
      <label className="flex min-h-12 items-start gap-3">
        <input
          type="checkbox"
          name="familyConsent"
          defaultChecked={a?.familyConsent}
          className="mt-1 size-6"
        />
        <span>
          Keluarga sudah mengizinkan kabar ini ditayangkan (wajib untuk sukacita dan dukacita yang
          diterbitkan).
        </span>
      </label>
      <label className="flex min-h-12 items-start gap-3">
        <input type="checkbox" name="notify" className="mt-1 size-6" />
        <span>
          Kirim notifikasi ke yang berlangganan (hanya pengumuman umum yang sedang tampil; tidak
          dikirim pukul 21.00–05.00; sekali per pengumuman).
        </span>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Status</span>
        <select name="status" defaultValue={a?.status ?? 'draf'} className={inputClass}>
          {(Object.keys(STATUS_LABELS) as (keyof typeof STATUS_LABELS)[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </label>
      {!a && (
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Untuk</span>
          <select name="scope" defaultValue="branch" className={inputClass}>
            <option value="branch">Cabang ini</option>
            {churchWide && <option value="church">Seluruh gereja</option>}
          </select>
        </label>
      )}
      {a && <input type="hidden" name="scope" value={a.branchId === null ? 'church' : 'branch'} />}
      <button
        type="submit"
        className="min-h-12 self-start rounded-xl bg-primary px-8 text-on-primary"
      >
        {a ? 'Simpan perubahan' : 'Simpan pengumuman'}
      </button>
    </form>
  )
}
