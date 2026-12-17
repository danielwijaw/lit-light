import { inputClass } from '@/blocks/fields'
import type { HouseholdOption, MemberRow } from '@/lib/data/members'
import { BRANCH_STATUS_LABELS, BRANCH_STATUSES, LIFE_STATUS_LABELS } from '@/lib/members/schema'
import { saveMemberAction } from './actions'

function Field(p: {
  label: string
  name: string
  value?: string | number | null
  max?: number
  type?: string
  hint?: string
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-semibold">{p.label}</span>
      <input
        name={p.name}
        type={p.type}
        maxLength={p.max}
        defaultValue={p.value ?? ''}
        className={inputClass}
      />
      {p.hint && <span className="text-sm">{p.hint}</span>}
    </label>
  )
}

/** Formulir jemaat (tambah/ubah). Tidak ada kolom NIK/KK/KTP, sengaja (AGENTS.md §4). */
export function MemberForm({
  member,
  households,
}: {
  member?: MemberRow
  households: HouseholdOption[]
}) {
  return (
    <form action={saveMemberAction} className="flex flex-col gap-5">
      {member && <input type="hidden" name="id" value={member.id} />}
      <Field label="Nama lengkap" name="fullName" value={member?.fullName} max={120} />
      <Field label="Nama panggilan (opsional)" name="nickname" value={member?.nickname} max={40} />
      <label className="flex flex-col gap-1">
        <span className="font-semibold">Jenis kelamin</span>
        <select name="sex" defaultValue={member?.sex ?? ''} className={inputClass}>
          <option value="">Tidak diisi</option>
          <option value="L">Laki-laki</option>
          <option value="P">Perempuan</option>
        </select>
      </label>

      <fieldset className="flex flex-col gap-3 rounded-2xl border border-primary/30 p-4">
        <legend className="px-2 text-lg font-semibold">Tanggal lahir (isi yang diketahui)</legend>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Tanggal" name="birthDay" type="number" value={member?.birthDay} />
          <Field label="Bulan (1–12)" name="birthMonth" type="number" value={member?.birthMonth} />
          <Field label="Tahun" name="birthYear" type="number" value={member?.birthYear} />
        </div>
      </fieldset>

      <Field
        label="No. WhatsApp (opsional)"
        name="wa"
        type="tel"
        value={member?.wa}
        max={25}
        hint="Mis. 0812-3456-7890. Hanya dilihat pengurus yang berhak."
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Status di cabang ini</span>
          <select
            name="branchStatus"
            defaultValue={member?.branchStatus ?? 'tetap'}
            className={inputClass}
          >
            {BRANCH_STATUSES.map((s) => (
              <option key={s} value={s}>
                {BRANCH_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Hidup / meninggal</span>
          <select
            name="lifeStatus"
            defaultValue={member?.lifeStatus ?? 'hidup'}
            className={inputClass}
          >
            {(Object.keys(LIFE_STATUS_LABELS) as (keyof typeof LIFE_STATUS_LABELS)[]).map((s) => (
              <option key={s} value={s}>
                {LIFE_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <fieldset className="flex flex-col gap-3 rounded-2xl border border-primary/30 p-4">
        <legend className="px-2 text-lg font-semibold">Tanggal penting (opsional)</legend>
        <Field label="Baptis" name="baptizedOn" type="date" value={member?.baptizedOn} />
        <Field label="Sidi" name="sidiOn" type="date" value={member?.sidiOn} />
        <Field label="Menikah" name="marriedOn" type="date" value={member?.marriedOn} />
      </fieldset>

      <fieldset className="flex flex-col gap-3 rounded-2xl border border-primary/30 p-4">
        <legend className="px-2 text-lg font-semibold">Rumah tangga</legend>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">Rumah tangga</span>
          <select name="hh" defaultValue={member?.household?.id ?? 'none'} className={inputClass}>
            <option value="none">Belum ada / tidak diisi</option>
            <option value="new">Buat rumah tangga baru (isi di bawah)</option>
            {households.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="Nama rumah tangga baru"
          name="hhName"
          max={100}
          hint="Hanya dipakai bila memilih “Buat rumah tangga baru”."
        />
        <Field label="Alamat rumah tangga baru" name="hhAddress" max={300} />
        {member?.household?.address && (
          <p>Alamat rumah tangga saat ini: {member.household.address}</p>
        )}
      </fieldset>

      <button
        type="submit"
        className="min-h-12 self-start rounded-xl bg-primary px-8 text-on-primary"
      >
        {member ? 'Simpan perubahan' : 'Tambah jemaat'}
      </button>
    </form>
  )
}
