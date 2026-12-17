import { z } from 'zod'

export const FAQ_SLOTS = 6
export const schema = z.object({
  items: z
    .array(z.object({ q: z.string().trim().min(1).max(150), a: z.string().trim().min(1).max(600) }))
    .min(1)
    .max(FAQ_SLOTS),
})
export const defaults = { items: [{ q: '', a: '' }] }
/** Pasangan yang salah satunya kosong dibuang. */
export const fromForm = (get: (f: string) => string) => ({
  items: Array.from({ length: FAQ_SLOTS }, (_, i) => ({
    q: get(`q${i}`).trim(),
    a: get(`a${i}`).trim(),
  })).filter((x) => x.q || x.a),
})
