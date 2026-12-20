import { AdminPage, Notice, NoAccess, Panel } from '@/components/admin/AdminPage'
import { BTN_PRIMARY, BTN_SECONDARY, LINK_INLINE } from '@/components/ui'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { inputClass } from '@/blocks/fields'
import { can } from '@/lib/auth/permissions'
import { getSession } from '@/lib/auth/session'
import { clampSetupStep, LAST_SETUP_STEP, SERVICE_TIME_ROWS, SETUP_STEPS } from '@/lib/church/setup'
import { getChurchProfile } from '@/lib/data/church'
import { getGrants } from '@/lib/data/grants'
import { TEXT_SIZES, TEXT_SIZE_LABELS } from '@/lib/text-size'
import { isThemeId, THEMES, THEME_IDS, type ThemeId } from '@/lib/theme/presets'
import { LogoField, LOGO_GALAT } from '@/components/LogoField'
import { persiapanAction } from './actions'

export const instant = false
export const metadata = { title: 'Persiapan situs' }

const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
const MOOD: Record<ThemeId, string> = {
  pelita: 'Krem kertas, amber lampu, cokelat kayu',
  garam: 'Putih bersih, abu hangat, biru tua',
  zaitun: 'Krem, hijau zaitun, cokelat',
  senja: 'Peach lembut, terakota, ungu tua',
  laut: 'Putih, biru laut, pasir',
  'kayu-salib': 'Gelap tenang dengan emas lembut',
}
// Kelas statis (Tailwind harus melihat teksnya utuh): kartu terpilih dan pratinjau mengikuti radio yang dicentang, tanpa JavaScript.
const PICK: Record<ThemeId, { card: string; tag: string; show: string }> = {
  pelita: {
    card: 'group-has-[#t-pelita:checked]/w:border-[3px] group-has-[#t-pelita:checked]/w:border-ink',
    tag: 'hidden group-has-[#t-pelita:checked]/w:inline',
    show: 'hidden group-has-[#t-pelita:checked]/w:flex',
  },
  garam: {
    card: 'group-has-[#t-garam:checked]/w:border-[3px] group-has-[#t-garam:checked]/w:border-ink',
    tag: 'hidden group-has-[#t-garam:checked]/w:inline',
    show: 'hidden group-has-[#t-garam:checked]/w:flex',
  },
  zaitun: {
    card: 'group-has-[#t-zaitun:checked]/w:border-[3px] group-has-[#t-zaitun:checked]/w:border-ink',
    tag: 'hidden group-has-[#t-zaitun:checked]/w:inline',
    show: 'hidden group-has-[#t-zaitun:checked]/w:flex',
  },
  senja: {
    card: 'group-has-[#t-senja:checked]/w:border-[3px] group-has-[#t-senja:checked]/w:border-ink',
    tag: 'hidden group-has-[#t-senja:checked]/w:inline',
    show: 'hidden group-has-[#t-senja:checked]/w:flex',
  },
  laut: {
    card: 'group-has-[#t-laut:checked]/w:border-[3px] group-has-[#t-laut:checked]/w:border-ink',
    tag: 'hidden group-has-[#t-laut:checked]/w:inline',
    show: 'hidden group-has-[#t-laut:checked]/w:flex',
  },
  'kayu-salib': {
    card: 'group-has-[#t-kayu-salib:checked]/w:border-[3px] group-has-[#t-kayu-salib:checked]/w:border-ink',
    tag: 'hidden group-has-[#t-kayu-salib:checked]/w:inline',
    show: 'hidden group-has-[#t-kayu-salib:checked]/w:flex',
  },
}

const GALAT: Record<string, string> = {
  izin: 'Pengaturan ini hanya untuk Admin Gereja.',
  'tanpa-logo': 'Belum ada logo. Unggah logo di langkah 1 dulu.',
  warna:
    'Logo ini nyaris tanpa warna (hitam-putih), jadi tidak ada saran. Pilih warna yang Anda suka.',
  isian:
    'Ada isian yang belum tepat (nama wajib, jam HH:MM, nomor WhatsApp yang benar, minimal satu jadwal ibadah).',
}

function Field(p: { label: string; name: string; value: string; max: number; type?: string }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="font-semibold">{p.label}</span>
      <input
        name={p.name}
        type={p.type}
        maxLength={p.max}
        defaultValue={p.value}
        className={inputClass}
      />
    </label>
  )
}

export default async function Persiapan({
  searchParams,
}: {
  searchParams: Promise<{ langkah?: string; galat?: string; saran?: string }>
}) {
  const session = await getSession()
  if (!session) redirect('/admin/masuk')
  const grants = await getGrants(session.user.id)
  if (!can({ grants }, 'user.manage', null)) {
    return <NoAccess title="Persiapan situs">Persiapan situs hanya untuk Admin Gereja.</NoAccess>
  }
  const church = await getChurchProfile()
  if (!church) {
    return (
      <NoAccess title="Persiapan situs">
        Belum ada data gereja. Jalankan `pnpm db:init` atau isi data demo.
      </NoAccess>
    )
  }

  const q = await searchParams
  const step = q.langkah ? clampSetupStep(q.langkah) : clampSetupStep(church.setupStep + 1)
  const meta = SETUP_STEPS[step - 1]
  const chosen = isThemeId(q.saran) ? q.saran : church.theme
  const rows = Array.from({ length: SERVICE_TIME_ROWS }, (_, i) => church.serviceTimes[i])

  return (
    <AdminPage
      title={meta.ask}
      description={`Langkah ${step} dari ${LAST_SETUP_STEP} · ${meta.hint}`}
    >
      {q.galat && (
        <Notice kind="error">
          {GALAT[q.galat] ?? LOGO_GALAT[q.galat] ?? 'Terjadi kesalahan.'}
        </Notice>
      )}

      <Panel>
        <form action={persiapanAction} className="flex flex-col gap-6">
          <input type="hidden" name="step" value={step} />
          {/* Tombol bawaan saat Enter ditekan: simpan dan lanjut. */}
          <button type="submit" name="intent" value="next" tabIndex={-1} className="sr-only">
            Simpan dan lanjut
          </button>

          {step === 1 && (
            <div className="flex max-w-xl flex-col gap-4">
              <Field label="Nama gereja" name="name" value={church.name} max={120} />
              <Field
                label="Kalimat singkat di bawah nama (opsional)"
                name="tagline"
                value={church.tagline}
                max={200}
              />
              <LogoField mediaId={church.logoMediaId} />
            </div>
          )}

          {step === 2 && (
            <div className="group/w flex flex-wrap gap-7">
              {THEME_IDS.map((id) => (
                <input
                  key={id}
                  id={`t-${id}`}
                  type="radio"
                  name="theme"
                  value={id}
                  defaultChecked={chosen === id}
                  className="sr-only"
                />
              ))}
              <div className="grid min-w-0 flex-[999_1_34rem] grid-cols-[repeat(auto-fill,minmax(13.75rem,1fr))] content-start gap-3.5">
                {THEME_IDS.map((id) => (
                  <label
                    key={id}
                    htmlFor={`t-${id}`}
                    data-theme={id}
                    className={`press flex cursor-pointer flex-col gap-2.5 rounded-[18px] border border-line bg-white p-3.5 text-[#3b2616] ${PICK[id].card}`}
                  >
                    <span className="flex h-14 overflow-hidden rounded-xl" aria-hidden="true">
                      <span className="flex-[3] bg-surface" />
                      <span className="flex-[2] bg-primary" />
                      <span className="flex-1 bg-accent" />
                      <span className="flex-1 bg-board" />
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <b className="text-[1.0625rem]">{THEMES[id].label}</b>
                      <span className="text-[0.8125rem] font-bold text-green-700">
                        <span className={PICK[id].tag}>Dipilih</span>
                        {id === 'pelita' && <span className="ml-1 text-muted">Bawaan</span>}
                      </span>
                    </span>
                    <span className="text-sm text-[#5c4636]">{MOOD[id]}</span>
                  </label>
                ))}
              </div>

              <aside className="flex flex-[1_1_18.75rem] flex-col gap-3.5 md:max-w-[22.5rem]">
                <span className="font-bold">Pratinjau</span>
                {THEME_IDS.map((id) => (
                  <div
                    key={id}
                    data-theme={id}
                    className={`${PICK[id].show} flex-col gap-3 rounded-3xl border border-line bg-surface p-5 text-ink`}
                  >
                    <span className="text-[1.375rem] font-extrabold leading-tight">
                      Shalom, selamat datang
                    </span>
                    <div className="flex flex-col gap-0.5 rounded-2xl bg-board p-3.5 text-on-board">
                      <b className="text-xs text-accent">IBADAH TERDEKAT</b>
                      <b className="text-[1.0625rem]">Minggu, 20 Des · 07.00</b>
                    </div>
                    <div className="rounded-2xl border border-line bg-surface shadow-sm p-3.5">
                      <span className="font-semibold">Terang yang tidak disembunyikan</span>
                    </div>
                    <span className="flex min-h-12 items-center justify-center rounded-[14px] bg-primary font-bold text-on-primary">
                      Ajukan pelayanan
                    </span>
                  </div>
                ))}
                {q.saran && isThemeId(q.saran) && (
                  <p role="status" className="rounded-[14px] bg-accent/20 px-3.5 py-3 text-sm">
                    Saran dari logo: {THEMES[q.saran].label}. Belum tersimpan; tekan Simpan &amp;
                    lanjut bila cocok.
                  </p>
                )}
                <p className="rounded-[14px] bg-green-100 px-3.5 py-3 text-sm text-green-900">
                  Tulisan di semua bagian lolos cek mudah dibaca (kontras minimal 4,5 : 1).
                </p>
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 font-semibold">Ukuran huruf untuk jemaat</legend>
                  <div className="flex gap-2">
                    {TEXT_SIZES.map((s) => (
                      <label key={s} className="flex-1">
                        <input
                          type="radio"
                          name="textScale"
                          value={s}
                          defaultChecked={church.textScale === s}
                          className="peer sr-only"
                        />
                        <span className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-line bg-white text-center peer-checked:border-2 peer-checked:border-ink peer-checked:font-bold peer-focus-visible:outline peer-focus-visible:outline-2">
                          {TEXT_SIZE_LABELS[s]}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              </aside>
            </div>
          )}

          {step === 3 && (
            <fieldset className="flex max-w-3xl flex-col gap-3">
              <legend className="sr-only">Jadwal ibadah rutin</legend>
              {rows.map((t, i) => (
                <div key={i} className="grid gap-2 sm:grid-cols-[9rem_8rem_1fr]">
                  <select
                    name={`t${i}_day`}
                    aria-label={`Hari jadwal ${i + 1}`}
                    defaultValue={t?.dayOfWeek ?? 0}
                    className={inputClass}
                  >
                    {DAYS.map((d, n) => (
                      <option key={d} value={n}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <input
                    name={`t${i}_time`}
                    type="time"
                    aria-label={`Jam jadwal ${i + 1}`}
                    defaultValue={t?.startTime ?? '09:00'}
                    className={inputClass}
                  />
                  <input
                    name={`t${i}_label`}
                    aria-label={`Nama ibadah ${i + 1}`}
                    placeholder="Nama ibadah (kosongkan bila tidak ada)"
                    maxLength={60}
                    defaultValue={t?.label ?? ''}
                    className={inputClass}
                  />
                </div>
              ))}
            </fieldset>
          )}

          {step === 4 && (
            <div className="flex max-w-xl flex-col gap-4">
              <Field label="Alamat" name="address" value={church.address} max={300} />
              <Field label="Kota" name="city" value={church.city} max={80} />
              <Field label="Jam kantor" name="officeHours" value={church.officeHours} max={200} />
              <Field
                label="WhatsApp kantor"
                name="officeWa"
                type="tel"
                value={church.officeWa}
                max={25}
              />
              <Field
                label="Nama penyambut tamu baru"
                name="greeterName"
                value={church.greeterName}
                max={80}
              />
            </div>
          )}

          {step === 5 && (
            <section className="flex max-w-xl flex-col gap-4">
              <p>
                QRIS dan nomor rekening persembahan dikelola di halaman Keuangan. Perubahannya perlu
                persetujuan Admin kedua supaya aman dari salah ketik atau penyalahgunaan, jadi tidak
                diisi di sini.
              </p>
              <Link className={`${BTN_PRIMARY} self-start`} href="/admin/keuangan/publik">
                Atur QRIS dan rekening
              </Link>
              <p>
                Setelah selesai, situs sudah bisa dipakai. Lanjutkan dengan{' '}
                <Link className={LINK_INLINE} href="/admin/minggu">
                  Siapkan Minggu
                </Link>
                .
              </p>
            </section>
          )}

          <div className="flex flex-wrap justify-between gap-3 border-t border-line pt-5">
            <div className="flex flex-wrap gap-3">
              {step > 1 && (
                <button
                  type="submit"
                  name="intent"
                  value="prev"
                  formNoValidate
                  className={BTN_SECONDARY}
                >
                  Kembali
                </button>
              )}
              <button type="submit" name="intent" value="exit" className={BTN_SECONDARY}>
                Simpan dan keluar
              </button>
            </div>
            <div className="flex flex-wrap gap-3">
              {step === 2 && (
                <button type="submit" name="intent" value="saran" className={BTN_SECONDARY}>
                  Ambil dari logo
                </button>
              )}
              <button type="submit" name="intent" value="next" className={BTN_PRIMARY}>
                {step === LAST_SETUP_STEP ? 'Selesai' : 'Simpan & lanjut'}
              </button>
            </div>
          </div>
        </form>
      </Panel>
    </AdminPage>
  )
}
