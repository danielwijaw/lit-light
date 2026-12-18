import { describe, expect, it } from 'vitest'
import type { ChurchProfileInput } from './schema'
import {
  applyProfileStep,
  clampSetupStep,
  LAST_SETUP_STEP,
  serviceTimesFromForm,
  SETUP_STEPS,
} from './setup'

const fd = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const profile: ChurchProfileInput = {
  name: 'GKI',
  tagline: '',
  city: 'Bogor',
  address: 'Jl. A',
  officeHours: '',
  officeWa: '',
  greeterName: '',
  theme: 'pelita',
  textScale: 'besar',
}

describe('clampSetupStep', () => {
  it('di luar rentang atau bukan angka → 1', () => {
    expect(clampSetupStep('5')).toBe(5)
    for (const bad of ['0', '6', 'x', undefined, '2.5']) expect(clampSetupStep(bad)).toBe(1)
    expect(SETUP_STEPS).toHaveLength(LAST_SETUP_STEP)
  })
})

describe('applyProfileStep', () => {
  it('langkah 1 hanya mengubah nama dan kalimat singkat', () => {
    const r = applyProfileStep(profile, 1, fd({ name: ' Baru ', tagline: 'Salam', city: 'X' }))
    expect(r).toMatchObject({ name: 'Baru', tagline: 'Salam', city: 'Bogor' })
    expect(applyProfileStep(profile, 1, fd({ name: '' }))).toBeNull()
  })
  it('langkah 2: warna dan ukuran huruf; nilai asing ditolak', () => {
    expect(
      applyProfileStep(profile, 2, fd({ theme: 'laut', textScale: 'sangat-besar' })),
    ).toMatchObject({ theme: 'laut', textScale: 'sangat-besar' })
    expect(applyProfileStep(profile, 2, fd({ theme: 'ungu', textScale: 'besar' }))).toBeNull()
  })
  it('langkah 4: kontak; nomor WA tak valid ditolak; langkah tanpa isian tidak berubah', () => {
    expect(applyProfileStep(profile, 4, fd({ officeWa: '0812 3456 7890' }))?.officeWa).toBe(
      '6281234567890',
    )
    expect(applyProfileStep(profile, 4, fd({ officeWa: 'abc' }))).toBeNull()
    expect(applyProfileStep(profile, 5, fd({}))).toBe(profile)
  })
})

describe('serviceTimesFromForm', () => {
  it('baris kosong dilewati; hari dan jam divalidasi; minimal satu', () => {
    expect(
      serviceTimesFromForm(
        fd({
          t0_day: '0',
          t0_time: '07:00',
          t0_label: 'Raya',
          t1_day: '3',
          t1_time: '',
          t1_label: '',
        }),
      ),
    ).toEqual([{ dayOfWeek: 0, startTime: '07:00', label: 'Raya' }])
    expect(serviceTimesFromForm(fd({}))).toBeNull()
    expect(serviceTimesFromForm(fd({ t0_day: '9', t0_time: '07:00', t0_label: 'X' }))).toBeNull()
    expect(serviceTimesFromForm(fd({ t0_day: '1', t0_time: '7.00', t0_label: 'X' }))).toBeNull()
  })
})
