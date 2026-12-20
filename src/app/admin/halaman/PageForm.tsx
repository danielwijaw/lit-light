import { TEMPLATE_IDS, TEMPLATES } from '@/blocks/templates'
import { FormActions } from '@/components/admin/FormParts'
import { createPageAction } from './actions'

const input = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-4'

/** Formulir halaman baru: pilih template, judul, alamat, cakupan. */
export function PageForm({ churchWide }: { churchWide: boolean }) {
  return (
    <form action={createPageAction} className="form-grid">
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Mulai dari</span>
        <select name="template" defaultValue="tentang" className={input}>
          {TEMPLATE_IDS.map((id) => (
            <option key={id} value={id}>
              {TEMPLATES[id].label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Judul</span>
        <input name="title" required maxLength={100} className={input} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Alamat halaman (opsional, mis. tentang-kami)</span>
        <input name="slug" maxLength={40} className={input} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Berlaku untuk</span>
        <select name="scope" defaultValue="branch" className={input}>
          <option value="branch">Cabang saya</option>
          {churchWide && <option value="church">Seluruh gereja</option>}
        </select>
      </label>
      <FormActions submit="Buat halaman" cancel="/admin/halaman" />
    </form>
  )
}
