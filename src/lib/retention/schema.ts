import { z } from 'zod'

export type Retention = {
  guestMonths: number
  prayerClosedDays: number
  prayerOpenMonths: number
  requestClosedDays: number
  requestOpenMonths: number
}

/** Nilai bawaan = batas maksimum yang dijanjikan di Kebijakan Privasi; pengurus hanya boleh mempersingkat. */
export const RETENTION_DEFAULTS: Retention = {
  guestMonths: 12,
  prayerClosedDays: 90,
  prayerOpenMonths: 12,
  requestClosedDays: 90,
  requestOpenMonths: 12,
}

const months = z.coerce.number().int().min(1).max(12)
const days = z.coerce.number().int().min(1).max(365)

export const retentionSchema = z.object({
  guestMonths: months,
  prayerClosedDays: days,
  prayerOpenMonths: months,
  requestClosedDays: days,
  requestOpenMonths: months,
})

export const retentionFromForm = (f: FormData) =>
  retentionSchema.safeParse(
    Object.fromEntries(Object.keys(RETENTION_DEFAULTS).map((k) => [k, f.get(k)])),
  )
