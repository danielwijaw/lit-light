import { FormActions } from '@/components/admin/FormParts'
import { createEventAction } from './actions'

const input = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-4'

/** Formulir acara baru. Cakupan seluruh gereja hanya ditawarkan bila peran mengizinkan. */
export function EventForm({ churchWide }: { churchWide: boolean }) {
  return (
    <form action={createEventAction} className="form-grid">
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Nama acara</span>
        <input name="title" required maxLength={100} className={input} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Tanggal</span>
        <input name="startsOn" type="date" required className={input} />
      </label>
      <div className="flex gap-3">
        <label className="flex flex-1 flex-col gap-1">
          <span className="font-semibold">Jam mulai</span>
          <input name="startTime" type="time" required className={input} />
        </label>
        <label className="flex flex-1 flex-col gap-1">
          <span className="font-semibold">Jam selesai (opsional)</span>
          <input name="endTime" type="time" className={input} />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Tempat</span>
        <input name="location" maxLength={120} className={input} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Keterangan</span>
        <textarea name="description" rows={3} maxLength={500} className={input} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Pengulangan</span>
        <select name="repeat" defaultValue="none" className={input}>
          <option value="none">Sekali saja</option>
          <option value="weekly">Setiap minggu</option>
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Berulang sampai (opsional, hanya mingguan)</span>
        <input name="repeatUntil" type="date" className={input} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Berlaku untuk</span>
        <select name="scope" defaultValue="branch" className={input}>
          <option value="branch">Cabang saya</option>
          {churchWide && <option value="church">Seluruh gereja</option>}
        </select>
      </label>
      <FormActions submit="Simpan acara" cancel="/admin/kalender" />
    </form>
  )
}
