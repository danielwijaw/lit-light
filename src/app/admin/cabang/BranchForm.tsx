import { FormActions } from '@/components/admin/FormParts'
import { createBranchAction, updateBranchAction } from './actions'

const field = 'min-h-12 rounded-xl border border-primary/40 bg-white px-4'

function Fields({ b }: { b?: { name: string; address: string; mapsUrl: string } }) {
  return (
    <>
      <label className="flex flex-col gap-1">
        Nama cabang
        <input name="name" required maxLength={80} defaultValue={b?.name} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        Alamat
        <input name="address" maxLength={300} defaultValue={b?.address} className={field} />
      </label>
      <label className="flex flex-col gap-1">
        Tautan Google Maps (opsional)
        <input
          name="mapsUrl"
          type="url"
          maxLength={300}
          placeholder="https://maps.app.goo.gl/…"
          defaultValue={b?.mapsUrl}
          className={field}
        />
        <span className="text-sm text-muted">
          Kosongkan bila ingin tautan dibuat otomatis dari alamat.
        </span>
      </label>
    </>
  )
}

/** Formulir cabang (baru atau ubah). */
export function BranchForm({
  branch,
}: {
  branch?: { id: string; name: string; address: string; mapsUrl: string }
}) {
  return (
    <form action={branch ? updateBranchAction : createBranchAction} className="form-grid">
      {branch && <input type="hidden" name="id" value={branch.id} />}
      <Fields b={branch} />
      <FormActions submit={branch ? 'Simpan perubahan' : 'Tambah cabang'} cancel="/admin/cabang" />
    </form>
  )
}
