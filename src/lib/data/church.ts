import { cacheLife, cacheTag } from 'next/cache'
import { getEnv } from '@/lib/env'
import { getPool } from '@/lib/db/client'
import type { ChurchProfileInput } from '@/lib/church/schema'
import { DEMO_CHURCH } from '@/lib/mock/fixtures'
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
  logoPath: string | null
  theme: ThemeId
  serviceTimes: ServiceTime[]
}

// Mode mock: profil bisa diubah di memori (reset saat server restart); null = pakai fixture.
let mockOverride: ChurchProfileInput | null = null

/** Hanya untuk tes. */
export function resetMockChurch() {
  mockOverride = null
}

/** Satu-satunya pintu data profil gereja: fixture (mode mock) atau Postgres. */
export async function getChurchProfile(): Promise<ChurchProfile | null> {
  if (getEnv().USE_MOCK_DATA) {
    const { name, tagline, city, address, officeHours, officeWa, greeterName } = DEMO_CHURCH
    const { logoPath, theme, serviceTimes } = DEMO_CHURCH
    const base = { name, tagline, city, address, officeHours, officeWa, greeterName, theme }
    return { ...base, ...mockOverride, logoPath, serviceTimes }
  }

  const pool = getPool()
  const church = await pool.query(
    `SELECT id, name, tagline, city, address, office_hours, office_wa, greeter_name, logo_path, theme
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
    logoPath: row.logo_path ? String(row.logo_path) : null,
    theme: isThemeId(row.theme) ? row.theme : DEFAULT_THEME,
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
       office_wa = $6, greeter_name = $7, theme = $8
     WHERE id = (SELECT id FROM churches ORDER BY created_at LIMIT 1)`,
    [v.name, v.tagline, v.city, v.address, v.officeHours, v.officeWa, v.greeterName, v.theme],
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
