import { z } from 'zod'

// Tanpa foto di v1 (penyimpanan file belum diputuskan, D-19).
export const schema = z.object({
  name: z.string().trim().min(1).max(80),
  role: z.string().trim().max(80),
  bio: z.string().trim().max(500),
})
export const defaults = { name: '', role: '', bio: '' }
export const fromForm = (get: (f: string) => string) => ({
  name: get('name'),
  role: get('role'),
  bio: get('bio'),
})
