import { addRelation, getFamily } from '@/lib/data/family'
import { createMember, getMember, type MemberRow } from '@/lib/data/members'
import { getRequest } from '@/lib/data/services'
import { memberInputSchema } from '@/lib/members/schema'

export type ChildPreview =
  | { state: 'not_applicable' | 'not_done' | 'no_parent' }
  | {
      state: 'ready' | 'exists'
      childName: string
      bornOn: string
      parentName: string
      household: boolean
    }

const parts = (bornOn: string) => {
  const [y, m, d] = bornOn.split('-').map(Number)
  return { birthYear: y!, birthMonth: m!, birthDay: d! }
}
const sameBirth = (m: MemberRow, bornOn: string) => {
  const b = parts(bornOn)
  return m.birthYear === b.birthYear && m.birthMonth === b.birthMonth && m.birthDay === b.birthDay
}

async function inspect(branchId: string, requestId: string) {
  const req = await getRequest(branchId, requestId)
  if (!req || req.kind !== 'anak' || !req.child) return { state: 'not_applicable' as const }
  if (req.status !== 'selesai') return { state: 'not_done' as const }
  const parent = req.memberId ? await getMember(branchId, req.memberId) : null
  if (!parent || parent.anonymizedAt || parent.archive) return { state: 'no_parent' as const }
  const kids = (await getFamily(branchId, parent.id)).children
  const name = req.child.name.trim().toLowerCase()
  let exists = false
  for (const k of kids) {
    if (k.fullName.trim().toLowerCase() !== name) continue
    const m = await getMember(branchId, k.personId)
    if (m && sameBirth(m, req.child.bornOn)) exists = true
  }
  return { state: exists ? ('exists' as const) : ('ready' as const), req, parent, child: req.child }
}

/** Pratinjau untuk pengurus: siapa yang akan ditambahkan dan ke orang tua mana. Tidak mengubah apa pun. */
export async function childPreview(branchId: string, requestId: string): Promise<ChildPreview> {
  const r = await inspect(branchId, requestId)
  if (r.state === 'not_applicable' || r.state === 'not_done' || r.state === 'no_parent')
    return { state: r.state }
  return {
    state: r.state,
    childName: r.child.name,
    bornOn: r.child.bornOn,
    parentName: r.parent.fullName,
    household: r.parent.household !== null,
  }
}

export type AddChildResult = 'ok' | 'exists' | 'not_ready' | 'failed'

/**
 * Buat anak (nama + tanggal lahir, tanpa kontak) serumah dengan orang tua tertaut, lalu relasi `parent_of` kandung.
 * Idempoten: anak dengan nama + tanggal lahir yang sama pada orang tua itu dilewati.
 */
export async function addChildFromRequest(
  branchId: string,
  requestId: string,
): Promise<AddChildResult> {
  const r = await inspect(branchId, requestId)
  if (r.state === 'exists') return 'exists'
  if (r.state !== 'ready') return 'not_ready'
  const input = memberInputSchema.safeParse({
    fullName: r.child.name,
    nickname: '',
    sex: '',
    ...Object.fromEntries(Object.entries(parts(r.child.bornOn)).map(([k, v]) => [k, String(v)])),
    wa: '',
    lifeStatus: 'hidup',
    baptizedOn: '',
    sidiOn: '',
    marriedOn: '',
    branchStatus: r.parent.branchStatus,
    household: r.parent.household
      ? { mode: 'existing', id: r.parent.household.id }
      : { mode: 'none' },
  })
  if (!input.success) return 'failed'
  const created = await createMember(branchId, input.data)
  if (!created.ok) return 'failed'
  const rel = await addRelation(branchId, r.parent.id, {
    kind: 'child',
    other: created.id,
    subtype: 'kandung',
  })
  return rel === 'ok' ? 'ok' : 'failed'
}
