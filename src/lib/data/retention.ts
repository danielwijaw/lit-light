import { getPool } from '@/lib/db/client'
import { getEnv } from '@/lib/env'
import { RETENTION_DEFAULTS, type Retention } from '@/lib/retention/schema'

const mock = new Map<string, Retention>()

/** Hanya untuk tes. */
export function resetMockRetention() {
  mock.clear()
}

export async function getRetention(branchId: string): Promise<Retention> {
  if (getEnv().USE_MOCK_DATA) return mock.get(branchId) ?? RETENTION_DEFAULTS
  const r = await getPool().query(
    `SELECT guest_months, prayer_closed_days, prayer_open_months, request_closed_days, request_open_months
       FROM retention_settings WHERE branch_id = $1`,
    [branchId],
  )
  const row = r.rows[0]
  if (!row) return RETENTION_DEFAULTS
  return {
    guestMonths: Number(row.guest_months),
    prayerClosedDays: Number(row.prayer_closed_days),
    prayerOpenMonths: Number(row.prayer_open_months),
    requestClosedDays: Number(row.request_closed_days),
    requestOpenMonths: Number(row.request_open_months),
  }
}

export async function saveRetention(branchId: string, v: Retention): Promise<void> {
  if (getEnv().USE_MOCK_DATA) {
    mock.set(branchId, v)
    return
  }
  await getPool().query(
    `INSERT INTO retention_settings
       (branch_id, guest_months, prayer_closed_days, prayer_open_months, request_closed_days, request_open_months)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (branch_id) DO UPDATE SET guest_months = EXCLUDED.guest_months,
       prayer_closed_days = EXCLUDED.prayer_closed_days, prayer_open_months = EXCLUDED.prayer_open_months,
       request_closed_days = EXCLUDED.request_closed_days, request_open_months = EXCLUDED.request_open_months,
       updated_at = now()`,
    [
      branchId,
      v.guestMonths,
      v.prayerClosedDays,
      v.prayerOpenMonths,
      v.requestClosedDays,
      v.requestOpenMonths,
    ],
  )
}
