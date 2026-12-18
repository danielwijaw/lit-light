import { cacheLife, cacheTag } from 'next/cache'
import { getEnv } from '@/lib/env'
import { getPool } from '@/lib/db/client'
import type { ChurchProfileInput } from '@/lib/church/schema'
import { DEMO_CHURCH } from '@/lib/mock/fixtures'
import { DEFAULT_TEXT_SIZE, isTextSize, type TextSize } from '@/lib/text-size'
import { DEFAULT_THEME, isThemeId, type ThemeId } from '@/lib/theme/presets'

export type ServiceTime = { dayOfWeek: number; startTime: string; label: string }
export type ChurchProfile = {
  name: string
  tagline: string
  city: string
  address: string
  officeHours: string
  officeWa: string
  greeterName: string
  /** Id di tabel `media` (unggahan, dilayani `/media/<id>`); null = lambang pelita bawaan. */
  logoMediaId: string | null
  theme: ThemeId
  /** Ukuran huruf bawaan untuk jemaat; pilihan Aa di peramban tetap menang. */
  textScale: TextSize
  /** Wizard awal: 0 = belum mulai … 5 = selesai. */
  setupStep: number
  serviceTimes: ServiceTime[]
}

// Mode mock: profil bisa diubah di memori (reset saat server restart); null = pakai fixture.
let mockOverride: ChurchProfileInput | null = null
let mockSetupStep = 5
let mockLogo: string | null = null
let mockTimes: ServiceTime[] | null = null

/** Hanya untuk tes. */
export function resetMockChurch() {
  mockOverride = null
  mockSetupStep = 5
  mockTimes = null
  mockLogo = null
}

/** Satu-satunya pintu data profil gereja: fixture (mode mock) atau Postgres. */
export async function getChurchProfile(): Promise<ChurchProfile | null> {
  if (getEnv().USE_MOCK_DATA) {
    const { name, tagline, city, address, officeHours, officeWa, greeterName } = DEMO_CHURCH
    const { theme, serviceTimes } = DEMO_CHURCH
    const base = { name, tagline, city, address, officeHours, officeWa, greeterName, theme }
    return {
      ...base,
      textScale: DEFAULT_TEXT_SIZE,
      ...mockOverride,
      logoMediaId: mockLogo,
      setupStep: mockSetupStep,
      serviceTimes: mockTimes ?? serviceTimes,
    }
  }

  const pool = getPool()
  const church = await pool.query(
    `SELECT id, name, tagline, city, address, office_hours, office_wa, greeter_name, logo_media_id, theme,
            text_scale, setup_step
       FROM churches ORDER BY created_at LIMIT 1`,
  )
  const row = church.rows[0]
  if (!row) return null

  const times = await pool.query(
    `SELECT day_of_week, to_char(start_time, 'HH24:MI') AS start_time, label
       FROM service_times WHERE church_id = $1 ORDER BY day_of_week, start_time`,
    [row.id],
  )
  return {
    name: String(row.name),
    tagline: String(row.tagline ?? ''),
    city: String(row.city ?? ''),
    address: String(row.address ?? ''),
    officeHours: String(row.office_hours ?? ''),
    officeWa: String(row.office_wa ?? ''),
    greeterName: String(row.greeter_name ?? ''),
    logoMediaId: row.logo_media_id ? String(row.logo_media_id) : null,
    theme: isThemeId(row.theme) ? row.theme : DEFAULT_THEME,
    textScale: isTextSize(row.text_scale) ? row.text_scale : DEFAULT_TEXT_SIZE,
    setupStep: Number(row.setup_step ?? 5),
    serviceTimes: times.rows.map((t) => ({
      dayOfWeek: Number(t.day_of_week),
      startTime: String(t.start_time),
      label: String(t.label),
    })),
  }
}

export async function saveChurchProfile(v: ChurchProfileInput): Promise<void> {
  if (getEnv().USE_MOCK_DATA) {
    mockOverride = v
    return
  }
  await getPool().query(
    `UPDATE churches SET name = $1, tagline = $2, city = $3, address = $4, office_hours = $5,
       office_wa = $6, greeter_name = $7, theme = $8, text_scale = $9
     WHERE id = (SELECT id FROM churches ORDER BY created_at LIMIT 1)`,
    [
      v.name,
      v.tagline,
      v.city,
      v.address,
      v.officeHours,
      v.officeWa,
      v.greeterName,
      v.theme,
      v.textScale,
    ],
  )
}

/** Pasang atau lepas logo (id media); null = kembali ke lambang pelita. */
export async function setChurchLogo(mediaId: string | null): Promise<void> {
  if (getEnv().USE_MOCK_DATA) {
    mockLogo = mediaId
    return
  }
  await getPool().query(
    `UPDATE churches SET logo_media_id = $1
     WHERE id = (SELECT id FROM churches ORDER BY created_at LIMIT 1)`,
    [mediaId],
  )
}

/** Catat kemajuan wizard awal; tidak pernah mundur. */
export async function setSetupStep(step: number): Promise<void> {
  if (getEnv().USE_MOCK_DATA) {
    mockSetupStep = Math.max(mockSetupStep, step)
    return
  }
  await getPool().query(
    `UPDATE churches SET setup_step = GREATEST(setup_step, $1)
     WHERE id = (SELECT id FROM churches ORDER BY created_at LIMIT 1)`,
    [step],
  )
}

/** Ganti seluruh jadwal ibadah rutin dalam satu pernyataan (atomik). */
export async function saveServiceTimes(times: ServiceTime[]): Promise<void> {
  if (getEnv().USE_MOCK_DATA) {
    mockTimes = times
    return
  }
  await getPool().query(
    `WITH c AS (SELECT id FROM churches ORDER BY created_at LIMIT 1),
          d AS (DELETE FROM service_times WHERE church_id = (SELECT id FROM c))
     INSERT INTO service_times (church_id, day_of_week, start_time, label)
     SELECT (SELECT id FROM c), x.d, x.t::time, x.l
       FROM unnest($1::int[], $2::text[], $3::text[]) AS x(d, t, l)`,
    [times.map((t) => t.dayOfWeek), times.map((t) => t.startTime), times.map((t) => t.label)],
  )
}

/** Tema untuk `<html data-theme>`: di-cache (halaman publik tetap statis), dibatalkan `updateTag('church')` saat profil disimpan. */
export async function getChurchTheme(): Promise<ThemeId> {
  'use cache'
  cacheLife('minutes')
  cacheTag('church')
  try {
    return (await getChurchProfile())?.theme ?? DEFAULT_THEME
  } catch {
    return DEFAULT_THEME // DB belum siap (mis. saat build): jangan menjatuhkan seluruh situs
  }
}

/** Ukuran huruf bawaan jemaat, di-cache seperti tema (tag `church`). */
export async function getChurchTextScale(): Promise<TextSize> {
  'use cache'
  cacheLife('minutes')
  cacheTag('church')
  try {
    return (await getChurchProfile())?.textScale ?? DEFAULT_TEXT_SIZE
  } catch {
    return DEFAULT_TEXT_SIZE
  }
}
