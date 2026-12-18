import { HARI_PENDEK } from './format'

/** "2026-12-23" → "Rab" (hari dalam WIB; tanggal murni, bebas zona waktu). */
export const dayLabelShort = (ymd: string) => HARI_PENDEK[new Date(`${ymd}T00:00:00Z`).getUTCDay()]
