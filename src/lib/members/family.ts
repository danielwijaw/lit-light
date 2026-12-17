import { z } from 'zod'
import { ageOf } from './schema'

export const PARENT_SUBTYPES = ['kandung', 'angkat', 'tiri', 'wali'] as const
export const SPOUSE_SUBTYPES = ['menikah', 'cerai', 'janda_duda'] as const
export type RelType = 'parent_of' | 'spouse_of'
export const SUBTYPE_LABELS: Record<string, string> = {
  kandung: 'kandung',
  angkat: 'angkat',
  tiri: 'tiri',
  wali: 'wali',
  menikah: 'menikah',
  cerai: 'cerai',
  janda_duda: 'janda/duda',
}

/** Satu baris relasi. `parent_of`: a orang tua b. `spouse_of`: tak berarah. */
export type Edge = {
  id: string
  a: string
  b: string
  type: RelType
  subtype: string
  marriedOn: string | null
}

export type Kin = { personId: string; edgeId: string; subtype: string }
export type Family = {
  parents: Kin[]
  children: Kin[]
  spouses: (Kin & { marriedOn: string | null })[]
  /** Saudara = berbagi minimal satu orang tua; `edgeId` kosong karena diturunkan, bukan disimpan. */
  siblings: string[]
  grandparents: string[]
  grandchildren: string[]
}

/** Turunkan keluarga terdekat satu orang dari kumpulan relasi (cukup memuat relasi dua tingkat di sekitarnya). */
export function deriveFamily(me: string, edges: readonly Edge[]): Family {
  const parentEdges = edges.filter((e) => e.type === 'parent_of')
  const parentsOf = (id: string) => parentEdges.filter((e) => e.b === id)
  const childrenOf = (id: string) => parentEdges.filter((e) => e.a === id)
  const uniq = (xs: string[]) => [...new Set(xs)]

  const parents = parentsOf(me).map((e) => ({ personId: e.a, edgeId: e.id, subtype: e.subtype }))
  const children = childrenOf(me).map((e) => ({ personId: e.b, edgeId: e.id, subtype: e.subtype }))
  const spouses = edges
    .filter((e) => e.type === 'spouse_of' && (e.a === me || e.b === me))
    .map((e) => ({
      personId: e.a === me ? e.b : e.a,
      edgeId: e.id,
      subtype: e.subtype,
      marriedOn: e.marriedOn,
    }))

  const siblings = uniq(parents.flatMap((p) => childrenOf(p.personId).map((e) => e.b))).filter(
    (id) => id !== me,
  )
  const grandparents = uniq(parents.flatMap((p) => parentsOf(p.personId).map((e) => e.a)))
  const grandchildren = uniq(children.flatMap((c) => childrenOf(c.personId).map((e) => e.b)))
  return { parents, children, spouses, siblings, grandparents, grandchildren }
}

/** Menjadikan `parent` orang tua dari `child` membentuk lingkaran bila `parent` sudah keturunan `child`. */
export function wouldCycle(parent: string, child: string, edges: readonly Edge[]): boolean {
  if (parent === child) return true
  const seen = new Set<string>()
  const stack = [child]
  while (stack.length) {
    const cur = stack.pop()!
    if (cur === parent) return true
    if (seen.has(cur)) continue
    seen.add(cur)
    for (const e of edges) if (e.type === 'parent_of' && e.a === cur) stack.push(e.b)
  }
  return false
}

const text = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v : '')

const relationSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('parent'), other: z.uuid(), subtype: z.enum(PARENT_SUBTYPES) }),
  z.object({ kind: z.literal('child'), other: z.uuid(), subtype: z.enum(PARENT_SUBTYPES) }),
  z.object({
    kind: z.literal('spouse'),
    other: z.uuid(),
    subtype: z.enum(SPOUSE_SUBTYPES),
    marriedOn: z
      .union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)])
      .refine((v) => v === '' || !Number.isNaN(Date.parse(`${v}T00:00:00Z`)))
      .transform((v) => v || null),
  }),
])
export type RelationInput = z.infer<typeof relationSchema>

export function relationFromForm(fd: FormData) {
  return relationSchema.safeParse({
    kind: text(fd.get('kind')),
    other: text(fd.get('other')),
    subtype: text(fd.get('subtype')),
    marriedOn: text(fd.get('marriedOn')),
  })
}

/** Ubah masukan "orang ini + orang lain" menjadi baris tersimpan (arah dan urutan sudah benar). */
export function toEdgeRow(
  me: string,
  input: RelationInput,
): { a: string; b: string; type: RelType; subtype: string; marriedOn: string | null } {
  if (input.kind === 'parent')
    return { a: input.other, b: me, type: 'parent_of', subtype: input.subtype, marriedOn: null }
  if (input.kind === 'child')
    return { a: me, b: input.other, type: 'parent_of', subtype: input.subtype, marriedOn: null }
  const [a, b] = me < input.other ? [me, input.other] : [input.other, me]
  return { a, b, type: 'spouse_of', subtype: input.subtype, marriedOn: input.marriedOn }
}

export const CONSENT_PURPOSES = ['warta', 'ulang_tahun', 'foto', 'kontak'] as const
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number]
export const CONSENT_METHODS = ['lisan', 'form', 'kertas'] as const
export type ConsentMethod = (typeof CONSENT_METHODS)[number]
export const PURPOSE_LABELS: Record<ConsentPurpose, string> = {
  warta: 'Nama tampil di warta (mis. ulang tahun, kabar sukacita/dukacita)',
  ulang_tahun: 'Ulang tahun tampil di situs publik',
  foto: 'Foto tampil di situs/warta',
  kontak: 'Dihubungi lewat WhatsApp oleh pengurus',
}
export const METHOD_LABELS: Record<ConsentMethod, string> = {
  lisan: 'Lisan',
  form: 'Formulir',
  kertas: 'Kertas',
}

export const consentInputSchema = z.object({
  purpose: z.enum(CONSENT_PURPOSES),
  method: z.enum(CONSENT_METHODS),
  grantedBy: z.union([z.literal(''), z.uuid()]).transform((v) => v || null),
})
export type ConsentInput = z.infer<typeof consentInputSchema>

/** Anak (<18) wajib disetujui orang tua/wali yang tertaut; dewasa menyetujui sendiri. Mengembalikan alasan penolakan atau null. */
export function consentProblem(
  member: { birthDay: number | null; birthMonth: number | null; birthYear: number | null },
  grantedBy: string | null,
  linkedParentIds: readonly string[],
  now = new Date(),
): 'wali_wajib' | 'bukan_wali' | 'dewasa_sendiri' | null {
  const age = ageOf(member, now)
  const child = age !== null && age < 18
  if (child) {
    if (!grantedBy) return 'wali_wajib'
    return linkedParentIds.includes(grantedBy) ? null : 'bukan_wali'
  }
  return grantedBy ? 'dewasa_sendiri' : null
}
