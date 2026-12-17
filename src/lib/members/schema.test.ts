import { describe, expect, it } from 'vitest'
import { ageOf, birthLabel, householdInputSchema, isChild, memberFromForm } from './schema'

const fd = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const base = { fullName: ' Budi Santoso ' }

describe('memberFromForm', () => {
  it('isian minimal: nama saja; bawaan jemaat tetap, hidup, tanpa rumah tangga', () => {
    const r = memberFromForm(fd(base))
    expect(r.success && r.data).toMatchObject({
      fullName: 'Budi Santoso',
      nickname: '',
      sex: null,
      birthDay: null,
      wa: null,
      lifeStatus: 'hidup',
      branchStatus: 'tetap',
      household: { mode: 'none' },
    })
  })
  it('isian lengkap: WA dinormalkan, tanggal, rumah tangga baru', () => {
    const r = memberFromForm(
      fd({
        ...base,
        nickname: 'Budi',
        sex: 'L',
        birthDay: '17',
        birthMonth: '8',
        birthYear: '1980',
        wa: '0812-3456-789',
        baptizedOn: '2000-01-02',
        hh: 'new',
        hhName: 'Keluarga Santoso',
        hhAddress: 'Jl. Contoh 1',
      }),
    )
    expect(r.success && r.data).toMatchObject({
      sex: 'L',
      birthDay: 17,
      birthMonth: 8,
      birthYear: 1980,
      wa: '628123456789',
      baptizedOn: '2000-01-02',
      household: { mode: 'new', name: 'Keluarga Santoso' },
    })
  })
  it('rumah tangga yang sudah ada harus uuid', () => {
    expect(
      memberFromForm(fd({ ...base, hh: '11111111-1111-4111-8111-111111111111' })).success,
    ).toBe(true)
    expect(memberFromForm(fd({ ...base, hh: 'bukan-uuid' })).success).toBe(false)
    expect(memberFromForm(fd({ ...base, hh: 'new', hhName: '' })).success).toBe(false)
  })
  it('menolak nama kosong/terlalu panjang, WA salah, jenis kelamin/status asing', () => {
    expect(memberFromForm(fd({ fullName: ' ' })).success).toBe(false)
    expect(memberFromForm(fd({ fullName: 'x'.repeat(121) })).success).toBe(false)
    expect(memberFromForm(fd({ ...base, wa: '123' })).success).toBe(false)
    expect(memberFromForm(fd({ ...base, sex: 'X' })).success).toBe(false)
    expect(memberFromForm(fd({ ...base, lifeStatus: 'hilang' })).success).toBe(false)
    expect(memberFromForm(fd({ ...base, branchStatus: 'vip' })).success).toBe(false)
  })
  it('tanggal lahir: tanggal butuh bulan, tidak boleh fiktif; 29 Feb tanpa tahun sah', () => {
    expect(memberFromForm(fd({ ...base, birthDay: '5' })).success).toBe(false)
    expect(memberFromForm(fd({ ...base, birthDay: '31', birthMonth: '2' })).success).toBe(false)
    expect(
      memberFromForm(fd({ ...base, birthDay: '29', birthMonth: '2', birthYear: '2001' })).success,
    ).toBe(false)
    expect(memberFromForm(fd({ ...base, birthDay: '29', birthMonth: '2' })).success).toBe(true)
    expect(
      memberFromForm(fd({ ...base, birthDay: '29', birthMonth: '2', birthYear: '2000' })).success,
    ).toBe(true)
    expect(memberFromForm(fd({ ...base, birthYear: '1850' })).success).toBe(false)
    expect(
      memberFromForm(fd({ ...base, birthYear: String(new Date().getUTCFullYear() + 1) })).success,
    ).toBe(false)
    expect(memberFromForm(fd({ ...base, birthMonth: '13' })).success).toBe(false)
  })
  it('tanggal baptis/sidi/nikah harus tanggal nyata', () => {
    expect(memberFromForm(fd({ ...base, baptizedOn: '2000-02-30' })).success).toBe(false)
    expect(memberFromForm(fd({ ...base, sidiOn: 'kemarin' })).success).toBe(false)
  })
  it('tidak ada kolom NIK/KK/KTP di skema', () => {
    const r = memberFromForm(fd({ ...base, nik: '3171000000000001' }))
    expect(r.success && JSON.stringify(r.data)).not.toContain('3171')
  })
})

describe('ageOf / isChild / birthLabel / household', () => {
  const now = new Date('2026-12-17T00:00:00Z')
  it('usia memperhitungkan bulan dan tanggal', () => {
    expect(ageOf({ birthDay: 18, birthMonth: 12, birthYear: 2008 }, now)).toBe(17)
    expect(ageOf({ birthDay: 17, birthMonth: 12, birthYear: 2008 }, now)).toBe(18)
    expect(ageOf({ birthDay: null, birthMonth: 11, birthYear: 2008 }, now)).toBe(18)
    expect(ageOf({ birthDay: null, birthMonth: 12, birthYear: 2008 }, now)).toBe(18)
    expect(ageOf({ birthDay: null, birthMonth: null, birthYear: 2008 }, now)).toBe(18)
    expect(ageOf({ birthDay: 1, birthMonth: 1, birthYear: null }, now)).toBeNull()
  })
  it('anak = di bawah 18; tahun tidak diketahui bukan anak', () => {
    expect(isChild({ birthDay: 18, birthMonth: 12, birthYear: 2008 }, now)).toBe(true)
    expect(isChild({ birthDay: 17, birthMonth: 12, birthYear: 2008 }, now)).toBe(false)
    expect(isChild({ birthDay: 1, birthMonth: 1, birthYear: null }, now)).toBe(false)
  })
  it('label lahir sesuai bagian yang diketahui', () => {
    expect(birthLabel({ birthDay: 17, birthMonth: 8, birthYear: 1980 })).toBe('17 Agustus 1980')
    expect(birthLabel({ birthDay: 17, birthMonth: 8, birthYear: null })).toBe('17 Agustus')
    expect(birthLabel({ birthDay: null, birthMonth: null, birthYear: 1980 })).toBe('1980')
    expect(birthLabel({ birthDay: null, birthMonth: null, birthYear: null })).toBe('')
  })
  it('rumah tangga butuh nama', () => {
    expect(householdInputSchema.safeParse({ name: 'K', address: '' }).success).toBe(true)
    expect(householdInputSchema.safeParse({ name: ' ', address: '' }).success).toBe(false)
  })
})
