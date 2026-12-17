import { z } from 'zod'

// Kutipan pendek + atribusi; teks Alkitab pihak ketiga tidak dibundel (D-03), pengurus mengetik sendiri.
export const schema = z.object({
  reference: z.string().trim().min(1).max(60),
  text: z.string().trim().min(1).max(400),
  attribution: z.string().trim().max(80),
})
export const defaults = { reference: '', text: '', attribution: '' }
export const fromForm = (get: (f: string) => string) => ({
  reference: get('reference'),
  text: get('text'),
  attribution: get('attribution'),
})
