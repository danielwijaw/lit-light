import { consentedMemberIds } from '@/lib/data/family'
import { listAllMembers } from '@/lib/data/members'
import { publicName } from '@/lib/ministry/schema'
import { addDays } from '@/lib/weeks/content'

export type BirthdayDay = { date: string; names: string[] }

/**
 * Ulang tahun jemaat yang jatuh pada Senin–Minggu minggu itu, hanya yang punya persetujuan `ulang_tahun` aktif
 * (anak: lewat wali tertaut). Tampil sebagai nama panggilan / "Nama depan + inisial"; tanpa tahun lahir.
 * Diambil langsung tiap permintaan agar penarikan persetujuan berlaku seketika.
 */
export async function publicBirthdays(branchId: string, startsOn: string): Promise<BirthdayDay[]> {
  const days = Array.from({ length: 7 }, (_, i) => addDays(startsOn, i))
  const key = (m: number, d: number) =>
    `${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
  const wanted = new Map(days.map((d) => [d.slice(5), d]))
  const candidates = (await listAllMembers(branchId)).filter(
    (m) =>
      m.lifeStatus === 'hidup' &&
      !m.anonymizedAt &&
      m.birthMonth !== null &&
      m.birthDay !== null &&
      wanted.has(key(m.birthMonth, m.birthDay)),
  )
  if (candidates.length === 0) return []
  const ok = await consentedMemberIds(
    candidates.map((m) => m.id),
    'ulang_tahun',
  )
  const byDate = new Map<string, string[]>()
  for (const m of candidates) {
    if (!ok.has(m.id)) continue
    const date = wanted.get(key(m.birthMonth!, m.birthDay!))!
    byDate.set(date, [...(byDate.get(date) ?? []), publicName(m.fullName, m.nickname)])
  }
  return days
    .filter((d) => byDate.has(d))
    .map((date) => ({ date, names: byDate.get(date)!.sort((a, b) => a.localeCompare(b)) }))
}
