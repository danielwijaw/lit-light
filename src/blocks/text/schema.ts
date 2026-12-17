import { z } from 'zod'

export const schema = z.object({
  heading: z.string().trim().max(100),
  body: z.string().trim().max(3000),
})
export const defaults = { heading: '', body: '' }
export const fromForm = (get: (f: string) => string) => ({
  heading: get('heading'),
  body: get('body'),
})
