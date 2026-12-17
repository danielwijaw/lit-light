import { z } from 'zod'
import { normalizeWa } from '@/lib/guests/schema'

export const schema = z.object({
  label: z.string().trim().min(1).max(60),
  wa: z.string().regex(/^628\d{7,12}$/),
  message: z.string().trim().max(200),
})
export const defaults = { label: 'Hubungi kami lewat WhatsApp', wa: '', message: '' }
export const fromForm = (get: (f: string) => string) => ({
  label: get('label'),
  wa: normalizeWa(get('wa')) ?? '',
  message: get('message'),
})
