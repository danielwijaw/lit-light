import { FormActions } from '@/components/admin/FormParts'
import { KIND_LABELS, TYPE_KINDS } from '@/lib/services/schema'
import type { ServiceType } from '@/lib/data/services'
import { createTypeAction, updateTypeAction } from './actions'

const field = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-3'

function TypeFields({ t }: { t?: ServiceType }) {
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Nama layanan</span>
        <input name="name" required maxLength={60} defaultValue={t?.name} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Deskripsi singkat</span>
        <input name="description" maxLength={300} defaultValue={t?.description} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Ajukan paling lambat (hari sebelumnya)</span>
        <input
          name="leadDays"
          type="number"
          min={0}
          max={365}
          required
          defaultValue={t?.leadDays ?? 14}
          className={field}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">
          Syarat yang dicentang pengurus (satu per baris, tanpa unggah dokumen)
        </span>
        <textarea
          name="checklist"
          rows={3}
          defaultValue={t?.checklist.join('\n')}
          className={field}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Pertanyaan tambahan di formulir (satu per baris, maks. 6)</span>
        <textarea
          name="questions"
          rows={3}
          defaultValue={t?.questions.join('\n')}
          className={field}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-sm">Saat selesai dan ditautkan ke jemaat</span>
        <select name="kind" defaultValue={t?.kind ?? 'lainnya'} className={field}>
          {TYPE_KINDS.map((k) => (
            <option key={k} value={k}>
              {KIND_LABELS[k]}
            </option>
          ))}
        </select>
      </label>
    </>
  )
}

/** Formulir jenis layanan (baru atau ubah). */
export function TypeForm({ type }: { type?: ServiceType }) {
  return (
    <form action={type ? updateTypeAction : createTypeAction} className="form-grid">
      {type && <input type="hidden" name="id" value={type.id} />}
      <TypeFields t={type} />
      <FormActions
        submit={type ? 'Simpan perubahan' : 'Tambah jenis layanan'}
        cancel="/admin/layanan"
      />
    </form>
  )
}
