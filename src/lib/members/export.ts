import type { MemberRow } from '@/lib/data/members'
import { toCsv } from './csv'
import { COLUMNS } from './import'

const pad = (n: number) => String(n).padStart(2, '0')

/** Tanggal lahir sebagian dalam bentuk yang bisa dibaca kembali oleh impor. */
export function birthCell(m: Pick<MemberRow, 'birthDay' | 'birthMonth' | 'birthYear'>): string {
  const { birthDay: d, birthMonth: mo, birthYear: y } = m
  if (y !== null && mo !== null && d !== null) return `${y}-${pad(mo)}-${pad(d)}`
  if (y !== null && mo !== null) return `${y}-${pad(mo)}`
  if (y !== null) return String(y)
  if (mo !== null && d !== null) return `--${pad(mo)}-${pad(d)}`
  return ''
}

/** CSV ekspor jemaat: kolom sama dengan templat impor. Sel diamankan dari injeksi rumus Excel. */
export function membersToCsv(members: readonly MemberRow[]): string {
  const rows = members.map((m): string[] => [
    m.fullName,
    m.nickname,
    m.sex ?? '',
    birthCell(m),
    m.wa,
    m.lifeStatus,
    m.branchStatus,
    m.baptizedOn ?? '',
    m.sidiOn ?? '',
    m.marriedOn ?? '',
    m.household?.name ?? '',
    m.household?.address ?? '',
  ])
  return toCsv([[...COLUMNS], ...rows])
}
