import { Notice } from '@/components/admin/AdminPage'
import { BTN_PRIMARY, BTN_SECONDARY, LINK_INLINE } from '@/components/ui'
import Link from 'next/link'
import { MingguIni, type Highlight } from '@/components/MingguIni'
import { inputClass } from '@/blocks/fields'
import type { MenuItem } from '@/lib/data/pages'
import type { RosterRole } from '@/lib/data/roster'
import { ASSIGNMENT_LABELS } from '@/lib/ministry/schema'
import { MANUAL_PAGE_MAX, sundayLabel, type WeekContent } from '@/lib/weeks/content'
import { ANNOUNCEMENT_SLOTS, SERVICE_SLOTS } from '@/lib/weeks/form'
import { LAST_STEP, WIZARD_STEPS } from '@/lib/weeks/wizard'
import { wizardAction } from './actions'
import { SongList } from './SongList'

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
  /** Judul lagu (huruf kecil) → tanggal Senin minggu terbit terakhir menyanyikannya. */
  lastSung: Record<string, string>
  preview: {
    church: {
      name: string
      logoMediaId?: string | null
      city: string
      address: string
      officeHours: string
      officeWa: string
      serviceTimes: { dayOfWeek: number; startTime: string; label: string }[]
    }
    menu: MenuItem[]
  }
}) {
  const { startsOn, step, content, suggestedName, canPublish, published, roster, preview } = props
  const { lastSung } = props
  const meta = WIZARD_STEPS[step - 1]
  const services = content.services
  const highlight = (['tema', 'lagu', 'petugas', 'kabar'] as const)[step - 1] as
    Highlight | undefined
  const fieldset = 'flex flex-col gap-3 rounded-2xl border border-line bg-card p-5'
  const publicRoster = roster
    .map((r) => ({
      roleName: r.roleName,
      names: r.people.filter((p) => p.visible).map((p) => p.displayName),
    }))
    .filter((r) => r.names.length > 0)

  return (
    <section
      aria-labelledby="langkah"
      className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[260px_minmax(0,1fr)_360px]"
    >
      <nav aria-label="Langkah" className="flex flex-col gap-2 xl:col-span-2 2xl:col-span-1">
        <ol className="flex flex-wrap gap-2 2xl:flex-col 2xl:gap-1.5">
          {WIZARD_STEPS.map((s) => {
            const done = s.n < step
            return (
              <li
                key={s.n}
                aria-current={s.n === step ? 'step' : undefined}
                className={`flex items-center gap-3 rounded-xl p-2.5 font-semibold ${s.n === step ? 'bg-soft text-ink' : 'text-muted'}`}
              >
                <span
                  className={`flex size-7 flex-none items-center justify-center rounded-full text-sm font-extrabold ${s.n === step ? 'bg-primary text-on-primary' : done ? 'bg-green-100 text-green-800' : 'bg-line/50'}`}
                >
                  <span className="sr-only">Langkah </span>
                  {done ? '✓' : s.n}
                </span>
                <span className="hidden xl:inline">{s.title}</span>
              </li>
            )
          })}
        </ol>
        <p className="mt-2 hidden rounded-xl bg-surface p-3 text-sm text-muted 2xl:block">
          Tersimpan setiap pindah langkah. Boleh dilanjutkan besok.
        </p>
      </nav>

      <div className="flex min-w-0 flex-col gap-5 self-start rounded-2xl border border-line bg-surface p-6 shadow-sm">
        <div>
          <p className="text-sm font-semibold text-muted">
            Langkah {step} dari {LAST_STEP}
          </p>
          <h2 id="langkah" className="text-[1.5rem] font-extrabold leading-tight">
            {meta.ask}
          </h2>
          <p className="text-muted">{meta.hint}</p>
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
                <p>
                  Saran otomatis dari kalender gerejawi. Ganti atau kosongkan bila tidak sesuai.
                </p>
              )}
              {Array.from({ length: SERVICE_SLOTS }, (_, i) => (
                <fieldset key={i} className={fieldset}>
                  <legend className="sr-only">Ibadah {i + 1}</legend>
                  <p className="text-lg font-extrabold" aria-hidden="true">
                    Ibadah {i + 1}
                  </p>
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
                  <Field label="Tema" name={`s${i}_theme`} value={services[i]?.theme} max={120} />
                  <Field
                    label="Ayat"
                    name={`s${i}_scripture`}
                    value={services[i]?.scriptureRef}
                    max={60}
                  />
                  <Field
                    label="Pengkhotbah"
                    name={`s${i}_preacher`}
                    value={services[i]?.preacher}
                    max={80}
                  />
                </fieldset>
              ))}
            </>
          )}

          {step === 2 &&
            services.map((s, i) => {
              const seen = s.songs.filter((t) => lastSung[t.trim().toLowerCase()])
              return (
                <fieldset key={i} className={fieldset}>
                  <legend className="sr-only">{s.label}</legend>
                  <p className="text-lg font-extrabold" aria-hidden="true">
                    {s.label}
                  </p>
                  <SongList name={`s${i}_song`} initial={s.songs} />
                  {seen.length > 0 && (
                    <p className="text-sm text-muted">
                      Pernah dinyanyikan:{' '}
                      {seen.map((t, k) => (
                        <span key={t}>
                          {k > 0 && '; '}
                          <b>{t}</b> terakhir {sundayLabel(lastSung[t.trim().toLowerCase()])}
                        </span>
                      ))}
                      .
                    </p>
                  )}
                  <Field
                    label="Tautan ikut dari rumah (https, opsional)"
                    name={`s${i}_live`}
                    type="url"
                    value={s.livestreamUrl}
                    max={300}
                  />
                </fieldset>
              )
            })}

          {step === 3 && (
            <section className="flex flex-col gap-4">
              {roster.length === 0 ? (
                <p>Belum ada petugas dijadwalkan untuk {sundayLabel(startsOn)}.</p>
              ) : (
                <ul className="flex flex-col gap-3">
                  {roster.map((r) => (
                    <li key={r.roleName} className="rounded-2xl border border-line bg-card p-4">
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
              <Notice kind="info">
                Nama hanya tampil di situs, tayang, dan teks WhatsApp bila jemaat sudah memberi
                persetujuan &ldquo;nama tampil di warta&rdquo; (untuk anak: dari orang tua atau
                wali). Yang menolak jadwal atau belum berizin tidak ditampilkan.
              </Notice>
              <p className="flex flex-wrap gap-4">
                <Link className={LINK_INLINE} href="/admin/penatalayanan/jadwal">
                  Atur jadwal pelayan
                </Link>
                <Link className={LINK_INLINE} href="/admin/penatalayanan/rekap">
                  Rekap konfirmasi
                </Link>
              </p>
            </section>
          )}

          {step === 4 && (
            <fieldset className={fieldset}>
              <legend className="sr-only">Kabar jemaat</legend>
              <p className="text-lg font-extrabold" aria-hidden="true">
                Kabar jemaat
              </p>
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
            <>
              {Array.from({ length: MANUAL_PAGE_MAX }, (_, i) => {
                const m = content.manualPages[i]
                return (
                  <fieldset key={i} className={fieldset}>
                    <legend className="sr-only">Halaman tulisan {i + 1}</legend>
                    <p className="text-lg font-extrabold" aria-hidden="true">
                      Halaman tulisan {i + 1}
                    </p>
                    <Field label="Judul" name={`m${i}_title`} value={m?.title} max={100} />
                    <Field
                      label="Isi tulisan"
                      name={`m${i}_body`}
                      value={m?.body}
                      max={4000}
                      rows={8}
                    />
                    {m?.image && (
                      <>
                        <input type="hidden" name={`m${i}_mediaId`} value={m.image.mediaId} />
                        <input type="hidden" name={`m${i}_width`} value={m.image.width} />
                        <input type="hidden" name={`m${i}_height`} value={m.image.height} />
                        {/* eslint-disable-next-line @next/next/no-img-element -- pratinjau kecil dari berkas sendiri */}
                        <img
                          src={`/media/${m.image.mediaId}`}
                          alt=""
                          width={m.image.width}
                          height={m.image.height}
                          className="h-auto max-h-40 w-auto max-w-full self-start rounded-xl"
                        />
                        <label className="flex min-h-12 items-center gap-2">
                          <input type="checkbox" name={`m${i}_nofoto`} className="size-5" />
                          Buang foto ini
                        </label>
                      </>
                    )}
                    <label className="flex flex-col gap-1">
                      <span className="font-semibold">
                        {m?.image ? 'Ganti foto' : 'Tambah foto'}
                      </span>
                      <input
                        type="file"
                        name={`m${i}_file`}
                        accept="image/jpeg,image/png,image/webp"
                        className={`${inputClass} py-2`}
                      />
                      <span className="text-sm text-muted">
                        JPEG, PNG, atau WebP, maksimal 5 MB; lokasi dan metadata dibuang. Foto warta
                        tampil publik: pastikan orang di foto setuju, dan untuk anak minta izin
                        orang tuanya.
                      </span>
                    </label>
                    <Field
                      label="Deskripsi foto (dibacakan untuk yang tidak melihat)"
                      name={`m${i}_alt`}
                      value={m?.image?.alt}
                      max={160}
                    />
                    {m && (
                      <label className="flex min-h-12 items-center gap-2 font-semibold text-red-800">
                        <input
                          type="checkbox"
                          name={`m${i}_hapus`}
                          className="size-5 accent-red-700"
                        />
                        Hapus halaman tulisan ini
                      </label>
                    )}
                  </fieldset>
                )
              })}
              <p>
                Renungan harian punya halamannya sendiri:{' '}
                <Link className={LINK_INLINE} href="/admin/renungan">
                  buka Renungan
                </Link>
                .
              </p>
            </>
          )}

          {step === LAST_STEP && (
            <section className={fieldset}>
              <p>
                Pokok doa dikelola di halaman Doa. Sesudah itu periksa pratinjau di samping, lalu
                terbitkan.{' '}
                {published
                  ? 'Minggu ini sudah pernah terbit; menerbitkan lagi memperbarui isinya.'
                  : 'Belum terlihat oleh jemaat sampai diterbitkan.'}
              </p>
              <Link className={`${BTN_PRIMARY} self-start`} href="/admin/doa">
                Buka Pokok doa
              </Link>
            </section>
          )}

          <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-5">
            <div className="flex flex-wrap gap-3">
              {step > 1 && (
                <button type="submit" name="intent" value="prev" className={BTN_SECONDARY}>
                  Kembali
                </button>
              )}
              {step < LAST_STEP && (
                <button type="submit" name="intent" value="exit" className={BTN_SECONDARY}>
                  Simpan dan keluar
                </button>
              )}
            </div>
            {step < LAST_STEP && (
              <button type="submit" name="intent" value="next" className={BTN_PRIMARY}>
                Lanjut ke {WIZARD_STEPS[step].title.toLowerCase()}
              </button>
            )}
            {step === LAST_STEP && canPublish && (
              <button type="submit" name="intent" value="publish" className={BTN_PRIMARY}>
                {published ? 'Terbitkan perubahan' : 'Terbitkan'}
              </button>
            )}
            {step === LAST_STEP && !canPublish && (
              <p>Peran Anda dapat menyiapkan draf; penerbitan oleh Admin Gereja atau Sekretaris.</p>
            )}
          </div>
        </form>
      </div>

      <aside className="flex flex-col items-center gap-3 self-start rounded-2xl border border-line bg-soft/60 p-6 shadow-sm">
        <p className="self-start text-sm font-bold text-muted">Tampilan di HP jemaat</p>
        <div
          aria-label="Pratinjau HP"
          role="group"
          className="h-[640px] w-[300px] rounded-[2.25rem] bg-board p-2.5"
        >
          <div className="h-full w-full overflow-hidden rounded-[1.75rem] bg-surface">
            {/* inert: tautan di pratinjau tidak bisa diklik atau difokuskan */}
            <div inert className="w-[390px] origin-top-left scale-[0.718]">
              <MingguIni
                church={preview.church}
                startsOn={startsOn}
                week={content}
                menu={preview.menu}
                roster={publicRoster}
                highlight={highlight}
              />
            </div>
          </div>
        </div>
        <p className="text-center text-sm text-muted">
          Bagian yang sedang diisi diberi garis kuning. Pratinjau mengikuti isian yang sudah
          tersimpan.
        </p>
      </aside>
    </section>
  )
}
