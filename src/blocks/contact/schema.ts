import { z } from 'zod'
import { normalizeWa } from '@/lib/guests/schema'

export const schema = z.object({
  address: z.string().trim().max(200),
  wa: z.union([z.literal(''), z.string().regex(/^628\d{7,12}$/)]),
  hours: z.string().trim().max(200),
})
export const defaults = { address: '', wa: '', hours: '' }
export const fromForm = (get: (f: string) => string) => ({
  address: get('address'),
  // nomor salah → string tak valid agar ditolak, bukan diam-diam dikosongkan
  wa: normalizeWa(get('wa')) ?? 'tidak-valid',
  hours: get('hours'),
})
