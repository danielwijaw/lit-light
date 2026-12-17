import type { FamilyView } from '@/lib/data/family'
import { SUBTYPE_LABELS } from './family'

export type TreePerson = { id: string; name: string; note: string; self: boolean }
export type TreeRow = { key: string; label: string; people: TreePerson[] }

/**
 * Baris generasi untuk papan pohon keluarga (kakek-nenek → cucu). Hanya data yang memang tercatat: garis antar
 * kakek-nenek dan orang tua tidak digambar karena hubungannya tidak disimpan di tampilan ini (hindari garis palsu).
 * Baris kosong dibuang; baris jemaat sendiri selalu ada.
 */
export function treeRows(self: { id: string; fullName: string }, f: FamilyView): TreeRow[] {
  const kin = (
    xs: { personId: string; fullName: string; subtype?: string }[],
    note: (s: string | undefined) => string,
  ): TreePerson[] =>
    xs.map((x) => ({ id: x.personId, name: x.fullName, note: note(x.subtype), self: false }))
  const sub = (fallback: string) => (s: string | undefined) =>
    s && SUBTYPE_LABELS[s] && s !== 'kandung' ? `${fallback} (${SUBTYPE_LABELS[s]})` : fallback

  const middle: TreePerson[] = [
    ...kin(f.siblings, () => 'saudara'),
    { id: self.id, name: self.fullName, note: 'jemaat ini', self: true },
    ...kin(f.spouses, sub('pasangan')),
  ]
  const rows: TreeRow[] = [
    { key: 'kakek', label: 'Kakek & nenek', people: kin(f.grandparents, () => '') },
    { key: 'ortu', label: 'Orang tua', people: kin(f.parents, sub('orang tua')) },
    { key: 'saya', label: 'Generasi ini', people: middle },
    { key: 'anak', label: 'Anak', people: kin(f.children, sub('anak')) },
    { key: 'cucu', label: 'Cucu', people: kin(f.grandchildren, () => '') },
  ]
  return rows.filter((r) => r.people.length > 0)
}
