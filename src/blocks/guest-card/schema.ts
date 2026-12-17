import { z } from 'zod'

export const schema = z.object({
  heading: z.string().trim().min(1).max(100),
  body: z.string().trim().max(300),
})
export const defaults = {
  heading: 'Baru pertama kali datang?',
  body: 'Isi kartu tamu singkat, kami ingin menyapa Anda.',
}
export const fromForm = (get: (f: string) => string) => ({
  heading: get('heading'),
  body: get('body'),
})
