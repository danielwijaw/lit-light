import { inputClass, TextField } from '@/blocks/fields'
import { DAY_LABELS, KOMSEL_STATUS_LABELS, KOMSEL_STATUSES, type Komsel } from '@/lib/komsel/schema'
import { saveKomselAction } from './actions'

/** Formulir komsel (baru atau ubah). Tanpa alamat rumah dan kontak pribadi — kontak lewat WhatsApp kantor. */
export function KomselForm({ komsel }: { komsel?: Komsel }) {
  const k = komsel
  return (
    <form action={saveKomselAction} className="flex flex-col gap-4">
      {k && <input type="hidden" name="id" value={k.id} />}
      <TextField name="name" label="Nama komsel" value={k?.name} max={80} />
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Hari</span>
        <select name="dayOfWeek" defaultValue={k?.dayOfWeek ?? 5} className={inputClass}>
          {DAY_LABELS.map((d, i) => (
            <option key={d} value={i}>
              {d}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Jam mulai</span>
        <input
          name="startTime"
          type="time"
          required
          defaultValue={k?.startTime ?? '19:00'}
          className={inputClass}
        />
      </label>
      <TextField
        name="area"
        label="Wilayah (umum, mis. nama kelurahan atau perumahan)"
        value={k?.area}
        max={100}
      />
      <TextField
        name="description"
        label="Keterangan singkat"
        value={k?.description}
        max={300}
        rows={3}
      />
      <TextField
        name="leaderNickname"
        label="Nama panggilan pemimpin (opsional)"
        value={k?.leaderNickname}
        max={40}
      />
      <p className="text-sm">
        Jangan isi alamat rumah atau nomor pribadi. Calon peserta menghubungi lewat WhatsApp kantor;
        penyambut yang memberi lokasi pastinya.
      </p>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Tampil di situs?</span>
        <select name="status" defaultValue={k?.status ?? 'aktif'} className={inputClass}>
          {KOMSEL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {KOMSEL_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        className="min-h-12 rounded-xl bg-primary px-6 font-semibold text-white"
      >
        Simpan
      </button>
    </form>
  )
}
