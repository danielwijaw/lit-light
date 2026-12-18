import { z } from 'zod'
import { normalizeWa } from '@/lib/guests/schema'
import { TEXT_SIZES } from '@/lib/text-size'
import { THEME_IDS } from '@/lib/theme/presets'

const text = (max: number) => z.string().trim().max(max)

export const churchProfileSchema = z.object({
  name: text(120).min(1),
  tagline: text(200),
  city: text(80),
  address: text(300),
  officeHours: text(200),
  officeWa: z
    .string()
    .max(25)
    .transform((v, ctx) => {
      const n = normalizeWa(v)
      if (n === null) ctx.addIssue({ code: 'custom', message: 'nomor WhatsApp tidak valid' })
      return n ?? ''
    }),
  greeterName: text(80),
  theme: z.enum(THEME_IDS),
  textScale: z.preprocess((v) => (v === '' ? undefined : v), z.enum(TEXT_SIZES).default('besar')),
})

export type ChurchProfileInput = z.output<typeof churchProfileSchema>

const KEYS = Object.keys(churchProfileSchema.shape)

export const churchProfileFromForm = (f: FormData) =>
  churchProfileSchema.safeParse(Object.fromEntries(KEYS.map((k) => [k, f.get(k) ?? ''])))
