import Link from 'next/link'
import { MingguIni } from '@/components/MingguIni'
import { inputClass } from '@/blocks/fields'
import type { MenuItem } from '@/lib/data/pages'
import type { RosterRole } from '@/lib/data/roster'
import { ASSIGNMENT_LABELS } from '@/lib/ministry/schema'
import { sundayLabel, type WeekContent } from '@/lib/weeks/content'
import { ANNOUNCEMENT_SLOTS, SERVICE_SLOTS } from '@/lib/weeks/form'
import { FIELD_STEPS, LAST_STEP, WIZARD_STEPS } from '@/lib/weeks/wizard'
import { wizardAction } from './actions'

const KIND = [
  ['umum', 'Pengumuman'],
  ['sukacita', 'Sukacita'],
  ['dukacita', 'Dukacita'],
] as const

function Field(p: {
  label: string
  name: string
  value?: string
  max: number
  rows?: number
  type?: string
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-semibold">{p.label}</span>
      {p.rows ? (
        <textarea
          name={p.name}
          rows={p.rows}
          maxLength={p.max}
          defaultValue={p.value}
          className={inputClass}
        />
      ) : (
        <input
          name={p.name}
          type={p.type}
          maxLength={p.max}
          defaultValue={p.value}
          className={inputClass}
        />
      )}
    </label>
  )
}

/** Wizard "Siapkan Minggu": satu topik per layar, tersimpan tiap langkah (docs/design.md §5b). */
export function Wizard(props: {
  startsOn: string
  step: number
  content: WeekContent
  suggestedName: string
  canPublish: boolean
  published: boolean
  roster: RosterRole[]
  preview: {
    churchName: string
    tagline: string
    routine: { dayOfWeek: number; startTime: string; label: string }[]
    menu: MenuItem[]
  }
}) {
  const { startsOn, step, content, suggestedName, canPublish, published, roster, preview } = props
  const meta = WIZARD_STEPS[step - 1]
  const services = content.services

  return (
    <section aria-labelledby="langkah" className="flex flex-col gap-6">
      <ol className="flex gap-2" aria-label="Langkah">
        {WIZARD_STEPS.map((s) => (
          <li
            key={s.n}
            aria-current={s.n === step ? 'step' : undefined}
            className={`flex size-10 items-center justify-center rounded-full border-2 border-primary font-semibold ${s.n === step ? 'bg-primary text-on-primary' : ''}`}
          >
            <span className="sr-only">Langkah </span>
            {s.n}
          </li>
        ))}
      </ol>
      <div>
        <h2 id="langkah" className="text-2xl font-semibold">
          {meta.title}
        </h2>
        <p>
          Langkah {step} dari {LAST_STEP}. {meta.hint}
        </p>
      </div>

      <form action={wizardAction} className="flex flex-col gap-6">
        <input type="hidden" name="startsOn" value={startsOn} />
        <input type="hidden" name="step" value={step} />
        {/* Tombol bawaan saat Enter ditekan: lanjut (menyimpan langkah ini). */}
        {step < LAST_STEP && (
          <button type="submit" name="intent" value="next" tabIndex={-1} className="sr-only">
            Lanjut
          </button>
        )}

        {step === 1 && (
          <>
            <Field
              label="Nama minggu (mis. Minggu Adven IV)"
              name="liturgicalName"
              value={content.liturgicalName || suggestedName}
              max={60}
            />
            {!content.liturgicalName && suggestedName && (
              <p>Saran otomatis dari kalender gerejawi. Ganti atau kosongkan bila tidak sesuai.</p>
            )}
            {Array.from({ length: SERVICE_SLOTS }, (_, i) => (
              <fieldset
                key={i}
                className="flex flex-col gap-3 rounded-2xl border border-primary/30 p-4"
              >
                <legend className="px-2 text-lg font-semibold">Ibadah {i + 1}</legend>
                <Field
                  label="Nama ibadah (kosongkan bila tidak ada)"
                  name={`s${i}_label`}
                  value={services[i]?.label}
                  max={60}
                />
                <Field
                  label="Jam (HH:MM, mis. 09:30)"
                  name={`s${i}_time`}
                  value={services[i]?.time}
                  max={5}
                />
              </fieldset>
            ))}
          </>
        )}

        {step === 2 &&
          services.map((s, i) => (
            <fieldset
              key={i}
              className="flex flex-col gap-3 rounded-2xl border border-primary/30 p-4"
            >
              <legend className="px-2 text-lg font-semibold">{s.label}</legend>
              <Field label="Tema" name={`s${i}_theme`} value={s.theme} max={120} />
              <Field label="Ayat" name={`s${i}_scripture`} value={s.scriptureRef} max={60} />
              <Field label="Pengkhotbah" name={`s${i}_preacher`} value={s.preacher} max={80} />
            </fieldset>
          ))}

        {step === 3 &&
          services.map((s, i) => (
            <fieldset
              key={i}
              className="flex flex-col gap-3 rounded-2xl border border-primary/30 p-4"
            >
              <legend className="px-2 text-lg font-semibold">{s.label}</legend>
              <Field
                label="Lagu (satu per baris: nomor atau judul)"
                name={`s${i}_songs`}
                value={s.songs.join('\n')}
                max={800}
                rows={4}
              />
              <Field
                label="Tautan ikut dari rumah (https, opsional)"
                name={`s${i}_live`}
                type="url"
                value={s.livestreamUrl}
                max={300}
              />
            </fieldset>
          ))}

        {step === 4 && (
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
                    className={`${inputClass} sm:w-44`}
                  >
                    {KIND.map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                  <input
                    name={`a${i}_text`}
                    aria-label={`Isi kabar ${i + 1}`}
                    maxLength={300}
                    defaultValue={a?.text}
                    className={inputClass}
                  />
                </div>
              )
            })}
          </fieldset>
        )}

        {step === 5 && (
          <section className="flex flex-col gap-4">
            {roster.length === 0 ? (
              <p>Belum ada petugas dijadwalkan untuk {sundayLabel(startsOn)}.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {roster.map((r) => (
                  <li key={r.roleName} className="rounded-2xl bg-card p-4">
                    <p className="text-lg font-semibold">{r.roleName}</p>
                    <ul>
                      {r.people.map((p) => (
                        <li key={p.memberId}>
                          {p.fullName} · {ASSIGNMENT_LABELS[p.status]} ·{' '}
                          {p.visible ? 'tampil di situs' : 'tidak ditampilkan'}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
            <p role="note" className="rounded-xl bg-accent/20 p-4">
              Nama hanya tampil di situs, tayang, dan teks WhatsApp bila jemaat sudah memberi
              persetujuan &ldquo;nama tampil di warta&rdquo; (untuk anak: dari orang tua atau wali).
              Yang menolak jadwal atau belum berizin tidak ditampilkan.
            </p>
            <p className="flex flex-wrap gap-4">
              <Link className="underline" href="/admin/penatalayanan/jadwal">
                Atur jadwal pelayan
              </Link>
              <Link className="underline" href="/admin/penatalayanan/rekap">
                Rekap konfirmasi
              </Link>
            </p>
          </section>
        )}

        {step === LAST_STEP && (
          <>
            <p>
              Beginilah tampilan beranda di HP jemaat untuk {sundayLabel(startsOn)}.
              {published
                ? ' Minggu ini sudah pernah terbit; menerbitkan lagi memperbarui isinya.'
                : ' Belum terlihat oleh jemaat sampai diterbitkan.'}
            </p>
            <div
              aria-label="Pratinjau HP"
              role="group"
              className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[2rem] border-8 border-ink bg-surface"
            >
              {/* inert: tautan di pratinjau tidak bisa diklik atau difokuskan */}
              <div inert>
                <MingguIni
                  churchName={preview.churchName}
                  tagline={preview.tagline}
                  startsOn={startsOn}
                  week={content}
                  routine={preview.routine}
                  menu={preview.menu}
                  roster={roster
                    .map((r) => ({
                      roleName: r.roleName,
                      names: r.people.filter((p) => p.visible).map((p) => p.displayName),
                    }))
                    .filter((r) => r.names.length > 0)}
                />
              </div>
            </div>
          </>
        )}

        <div className="flex flex-wrap gap-3">
          {step > 1 && (
            <button
              type="submit"
              name="intent"
              value="prev"
              className="min-h-12 rounded-xl border border-primary px-6"
            >
              Kembali
            </button>
          )}
          {step < LAST_STEP && (
            <button
              type="submit"
              name="intent"
              value="next"
              className="min-h-12 rounded-xl bg-primary px-8 text-on-primary"
            >
              {step === FIELD_STEPS ? 'Lanjut ke pratinjau' : 'Lanjut'}
            </button>
          )}
          {step < LAST_STEP && (
            <button
              type="submit"
              name="intent"
              value="exit"
              className="min-h-12 rounded-xl border border-primary px-6"
            >
              Simpan dan keluar
            </button>
          )}
          {step === LAST_STEP && canPublish && (
            <button
              type="submit"
              name="intent"
              value="publish"
              className="min-h-12 rounded-xl bg-primary px-8 text-on-primary"
            >
              {published ? 'Terbitkan perubahan' : 'Terbitkan'}
            </button>
          )}
          {step === LAST_STEP && !canPublish && (
            <p>Peran Anda dapat menyiapkan draf; penerbitan oleh Admin Gereja atau Sekretaris.</p>
          )}
        </div>
      </form>
    </section>
  )
}
