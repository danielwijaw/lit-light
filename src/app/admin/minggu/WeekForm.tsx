import { ANNOUNCEMENT_SLOTS, SERVICE_SLOTS } from '@/lib/weeks/form'
import type { WeekContent } from '@/lib/weeks/content'
import { saveWeekAction } from './actions'

const input = 'min-h-12 w-full rounded-xl border border-primary/40 bg-card px-4'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-semibold">{label}</span>
      {children}
    </label>
  )
}

/** Formulir "Siapkan Minggu": satu halaman, semua isian terlihat (versi awal dari wizard 6 langkah). */
export function WeekForm(props: { startsOn: string; content: WeekContent; canPublish: boolean }) {
  const { startsOn, content, canPublish } = props
  return (
    <form action={saveWeekAction} className="flex flex-col gap-8">
      <input type="hidden" name="startsOn" value={startsOn} />

      <Field label="Nama minggu (mis. Minggu Adven IV)">
        <input
          name="liturgicalName"
          maxLength={60}
          defaultValue={content.liturgicalName}
          className={input}
        />
      </Field>

      {Array.from({ length: SERVICE_SLOTS }, (_, i) => {
        const s = content.services[i]
        return (
          <fieldset
            key={i}
            className="flex flex-col gap-3 rounded-2xl border border-primary/30 p-4"
          >
            <legend className="px-2 text-lg font-semibold">Ibadah {i + 1}</legend>
            <Field label="Nama ibadah (kosongkan bila tidak ada)">
              <input
                name={`s${i}_label`}
                maxLength={60}
                defaultValue={s?.label}
                className={input}
              />
            </Field>
            <Field label="Jam (HH:MM, mis. 09:30)">
              <input
                name={`s${i}_time`}
                maxLength={5}
                defaultValue={s?.time}
                inputMode="numeric"
                className={input}
              />
            </Field>
            <Field label="Tema">
              <input
                name={`s${i}_theme`}
                maxLength={120}
                defaultValue={s?.theme}
                className={input}
              />
            </Field>
            <Field label="Ayat">
              <input
                name={`s${i}_scripture`}
                maxLength={60}
                defaultValue={s?.scriptureRef}
                className={input}
              />
            </Field>
            <Field label="Pengkhotbah">
              <input
                name={`s${i}_preacher`}
                maxLength={80}
                defaultValue={s?.preacher}
                className={input}
              />
            </Field>
            <Field label="Lagu (satu per baris: nomor atau judul)">
              <textarea
                name={`s${i}_songs`}
                rows={3}
                defaultValue={s?.songs.join('\n')}
                className={input}
              />
            </Field>
            <Field label="Tautan ikut dari rumah (https, opsional)">
              <input
                name={`s${i}_live`}
                type="url"
                maxLength={300}
                defaultValue={s?.livestreamUrl}
                className={input}
              />
            </Field>
          </fieldset>
        )
      })}

      <fieldset className="flex flex-col gap-3 rounded-2xl border border-primary/30 p-4">
        <legend className="px-2 text-lg font-semibold">Kabar jemaat</legend>
        {Array.from({ length: ANNOUNCEMENT_SLOTS }, (_, i) => {
          const a = content.announcements[i]
          return (
            <div key={i} className="flex flex-col gap-2 sm:flex-row">
              <select
                name={`a${i}_kind`}
                aria-label={`Jenis kabar ${i + 1}`}
                defaultValue={a?.kind ?? 'umum'}
                className={`${input} sm:w-44`}
              >
                <option value="umum">Pengumuman</option>
                <option value="sukacita">Sukacita</option>
                <option value="dukacita">Dukacita</option>
              </select>
              <input
                name={`a${i}_text`}
                aria-label={`Isi kabar ${i + 1}`}
                maxLength={300}
                defaultValue={a?.text}
                className={input}
              />
            </div>
          )
        })}
      </fieldset>

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          name="intent"
          value="save"
          className="min-h-12 rounded-xl border border-primary px-6"
        >
          Simpan draf
        </button>
        {canPublish && (
          <button
            type="submit"
            name="intent"
            value="publish"
            className="min-h-12 rounded-xl bg-primary px-6 text-on-primary"
          >
            Terbitkan
          </button>
        )}
      </div>
    </form>
  )
}
