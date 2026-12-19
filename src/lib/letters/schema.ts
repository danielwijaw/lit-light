import { z } from 'zod'
import { hasLongNumber } from '@/lib/services/schema'

export const LETTER_KINDS = ['baptis', 'sidi', 'nikah'] as const
export type LetterKind = (typeof LETTER_KINDS)[number]
export const LETTER_KIND_LABELS: Record<LetterKind, string> = {
  baptis: 'Surat baptis',
  sidi: 'Surat sidi',
  nikah: 'Surat nikah',
}
/** Tanggal di data jemaat yang menjadi inti tiap jenis surat. */
export const LETTER_DATE_FIELD = {
  baptis: 'baptizedOn',
  sidi: 'sidiOn',
  nikah: 'marriedOn',
} as const

export const PLACEHOLDERS = [
  'nama',
  'pasangan',
  'tanggal_baptis',
  'tanggal_sidi',
  'tanggal_nikah',
  'gereja',
  'kota',
  'tanggal_surat',
] as const
export type Placeholder = (typeof PLACEHOLDERS)[number]
export const PLACEHOLDER_LABELS: Record<Placeholder, string> = {
  nama: 'nama jemaat',
  pasangan: 'nama pasangan',
  tanggal_baptis: 'tanggal baptis',
  tanggal_sidi: 'tanggal sidi',
  tanggal_nikah: 'tanggal nikah',
  gereja: 'nama gereja',
  kota: 'kota',
  tanggal_surat: 'tanggal surat',
}

export const PAPERS = ['A4', 'A5'] as const
export type Paper = (typeof PAPERS)[number]

export const PLACEHOLDER_RE = /\{\{\s*([a-z_]+)\s*\}\}/g

export const templateSchema = z
  .object({
    kind: z.enum(LETTER_KINDS),
    name: z.string().trim().min(1).max(60),
    title: z.string().trim().min(1).max(80),
    body: z.string().trim().min(1).max(2000),
    paper: z.enum(PAPERS),
    showLogo: z.boolean(),
    signerTitle: z.string().trim().max(60),
  })
  .superRefine((t, ctx) => {
    const known = new Set<string>(PLACEHOLDERS)
    const bad = [...t.body.matchAll(PLACEHOLDER_RE)].find((m) => !known.has(m[1]!))
    const stray = t.body.replace(PLACEHOLDER_RE, '').match(/\{\{|\}\}/)
    if (bad || stray)
      ctx.addIssue({ code: 'custom', path: ['body'], message: 'penanda tidak dikenal' })
    if ([t.name, t.title, t.body, t.signerTitle].some(hasLongNumber))
      ctx.addIssue({ code: 'custom', path: ['body'], message: 'jangan menulis nomor KTP/KK' })
  })
export type TemplateInput = z.infer<typeof templateSchema>

export const templateFromForm = (f: FormData) =>
  templateSchema.safeParse({
    kind: f.get('kind'),
    name: f.get('name'),
    title: f.get('title'),
    body: f.get('body'),
    paper: f.get('paper'),
    showLogo: f.get('showLogo') === 'on',
    signerTitle: f.get('signerTitle') ?? '',
  })
