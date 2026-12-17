import type { MemberRow } from '@/lib/data/members'
import { ageOf } from './schema'

// Batas bawaan (belum bisa diatur per gereja; jenis layanan anak berbeda antar denominasi).
export const ELDERLY_AGE = 70
export const SIDI_AGE_MIN = 12
export const ADULT_AGE = 18
export const GROWTH_YEARS = 5

export type Person = { id: string; name: string; age: number | null }
export type Report = {
  totals: { living: number; deceased: number; children: number; elderly: number }
  byBranchStatus: Record<string, number>
  birthdays: (Person & { day: number | null })[]
  anniversaries: { names: string[]; day: number; years: number }[]
  elderly: Person[]
  sidiAge: Person[]
  unbaptizedChildren: Person[]
  households: { id: string | null; name: string; living: number; children: number }[]
  growth: {
    year: number
    born: number
    baptized: number
    sidi: number
    left: number
    died: number
  }[]
}

const yearOf = (d: string | null) => (d ? Number(d.slice(0, 4)) : null)
const byName = (a: { name: string }, b: { name: string }) =>
  a.name.toLowerCase().localeCompare(b.name.toLowerCase())

/** Laporan dasar dari daftar jemaat satu cabang. `now` = hari ini menurut WIB (UTC digeser). Jemaat anonim tidak masuk daftar orang. */
export function buildReport(all: MemberRow[], now: Date): Report {
  // Daftar dan jumlah hanya untuk yang aktif; pertumbuhan memakai semua (arsip = jemaat yang pindah/meninggal).
  const rows = all.filter((m) => !m.archive)
  const month = now.getUTCMonth() + 1
  const year = now.getUTCFullYear()
  const live = rows.filter((m) => m.lifeStatus === 'hidup' && !m.anonymizedAt)
  const person = (m: MemberRow): Person => ({
    id: m.id,
    name: m.fullName,
    age: ageOf(m, now),
  })
  const age = (m: MemberRow) => ageOf(m, now)

  const byBranchStatus: Record<string, number> = {}
  for (const m of rows.filter((x) => x.lifeStatus === 'hidup'))
    byBranchStatus[m.branchStatus] = (byBranchStatus[m.branchStatus] ?? 0) + 1

  const children = live.filter((m) => (age(m) ?? ADULT_AGE) < ADULT_AGE)
  const elderly = live.filter((m) => (age(m) ?? 0) >= ELDERLY_AGE)

  // Pasangan sama-sama punya tanggal nikah yang sama: tampilkan satu baris per rumah tangga.
  const marriages = new Map<string, { names: string[]; day: number; years: number }>()
  for (const m of live) {
    if (!m.marriedOn || Number(m.marriedOn.slice(5, 7)) !== month) continue
    const key = `${m.household?.id ?? m.id}|${m.marriedOn}`
    const e = marriages.get(key) ?? {
      names: [],
      day: Number(m.marriedOn.slice(8, 10)),
      years: year - Number(m.marriedOn.slice(0, 4)),
    }
    e.names.push(m.fullName)
    marriages.set(key, e)
  }

  const hh = new Map<string, Report['households'][number]>()
  for (const m of live) {
    const key = m.household?.id ?? ''
    const e = hh.get(key) ?? {
      id: m.household?.id ?? null,
      name: m.household?.name ?? 'Belum punya rumah tangga',
      living: 0,
      children: 0,
    }
    e.living += 1
    if (children.includes(m)) e.children += 1
    hh.set(key, e)
  }

  const growth = Array.from({ length: GROWTH_YEARS }, (_, i) => {
    const y = year - i
    const n = (f: (m: MemberRow) => number | null) => all.filter((m) => f(m) === y).length
    const out = (died: boolean) =>
      all.filter(
        (m) =>
          m.archive && yearOf(m.archive.on) === y && (m.archive.reason === 'meninggal') === died,
      ).length
    return {
      year: y,
      born: n((m) => m.birthYear),
      baptized: n((m) => yearOf(m.baptizedOn)),
      sidi: n((m) => yearOf(m.sidiOn)),
      left: out(false),
      died: out(true),
    }
  })

  return {
    totals: {
      living: live.length,
      deceased: rows.filter((m) => m.lifeStatus === 'meninggal').length,
      children: children.length,
      elderly: elderly.length,
    },
    byBranchStatus,
    birthdays: live
      .filter((m) => m.birthMonth === month)
      .map((m) => ({ ...person(m), day: m.birthDay }))
      .sort((a, b) => (a.day ?? 99) - (b.day ?? 99) || byName(a, b)),
    anniversaries: [...marriages.values()]
      .map((e) => ({ ...e, names: e.names.sort() }))
      .sort((a, b) => a.day - b.day),
    elderly: elderly.map(person).sort(byName),
    sidiAge: live
      .filter((m) => (age(m) ?? -1) >= SIDI_AGE_MIN && (age(m) ?? 99) < ADULT_AGE && !m.sidiOn)
      .map(person)
      .sort(byName),
    unbaptizedChildren: children
      .filter((m) => !m.baptizedOn)
      .map(person)
      .sort(byName),
    households: [...hh.values()].sort(
      (a, b) => Number(a.id === null) - Number(b.id === null) || byName(a, b),
    ),
    growth,
  }
}
