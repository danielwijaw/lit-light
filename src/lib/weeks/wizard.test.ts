import { describe, expect, it } from 'vitest'
import { weekContentSchema } from './content'
import { applyStep, clampStep, LAST_STEP, WIZARD_STEPS } from './wizard'

const fd = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const base = weekContentSchema.parse({
  liturgicalName: 'Lama',
  services: [
    {
      label: 'Raya I',
      time: '07:00',
      theme: 'T1',
      scriptureRef: 'A 1:1',
      preacher: 'P1',
      livestreamUrl: '',
      songs: ['L1'],
    },
    {
      label: 'Raya II',
      time: '09:30',
      theme: 'T2',
      scriptureRef: '',
      preacher: '',
      livestreamUrl: '',
      songs: [],
    },
  ],
  announcements: [{ kind: 'umum', text: 'Lama' }],
})

describe('applyStep', () => {
  it('langkah 1: nama minggu, ibadah & jam; isian langkah lain tetap', () => {
    const r = applyStep(
      base,
      1,
      fd({
        liturgicalName: 'Adven IV',
        s0_label: 'Raya I',
        s0_time: '08:00',
        s1_label: 'Raya II',
        s1_time: '09:30',
        s2_label: 'Sore',
        s2_time: '16:00',
      }),
    )
    expect(r?.liturgicalName).toBe('Adven IV')
    expect(r?.services.map((s) => [s.label, s.time])).toEqual([
      ['Raya I', '08:00'],
      ['Raya II', '09:30'],
      ['Sore', '16:00'],
    ])
    expect(r?.services[0]).toMatchObject({ theme: 'T1', songs: ['L1'], preacher: 'P1' })
    expect(r?.announcements).toHaveLength(1)
  })
  it('langkah 1: menghapus ibadah tengah menjaga isian ibadah lain', () => {
    const r = applyStep(
      base,
      1,
      fd({ s0_label: '', s0_time: '07:00', s1_label: 'Raya II', s1_time: '09:30' }),
    )
    expect(r?.services).toHaveLength(1)
    expect(r?.services[0]).toMatchObject({ label: 'Raya II', theme: 'T2' })
  })
  it('langkah 1: semua ibadah kosong atau jam salah → null', () => {
    expect(applyStep(base, 1, fd({}))).toBeNull()
    expect(applyStep(base, 1, fd({ s0_label: 'X', s0_time: '9.30' }))).toBeNull()
  })
  it('langkah 2: tema, ayat, pengkhotbah per ibadah', () => {
    const r = applyStep(
      base,
      2,
      fd({ s0_theme: 'Baru', s0_scripture: 'B 2:2', s0_preacher: 'Pdt. X', s1_theme: '' }),
    )
    expect(r?.services[0]).toMatchObject({
      theme: 'Baru',
      scriptureRef: 'B 2:2',
      preacher: 'Pdt. X',
      time: '07:00',
    })
    expect(r?.services[1].theme).toBe('')
    expect(r?.liturgicalName).toBe('Lama')
    expect(applyStep(base, 2, fd({ s0_theme: 'x'.repeat(121) }))).toBeNull()
  })
  it('langkah 3: lagu per baris dan tautan https', () => {
    const r = applyStep(
      base,
      3,
      fd({ s0_songs: ' A \n\nB', s0_live: ' https://youtu.be/abcdefghijk ', s1_songs: '' }),
    )
    expect(r?.services[0].songs).toEqual(['A', 'B'])
    expect(r?.services[0].livestreamUrl).toBe('https://youtu.be/abcdefghijk')
    expect(r?.services[1].songs).toEqual([])
    expect(applyStep(base, 3, fd({ s0_live: 'http://x.test' }))).toBeNull()
  })
  it('langkah 4: kabar jemaat; jenis salah → null; kosong menghapus semua', () => {
    const r = applyStep(
      base,
      4,
      fd({ a0_kind: 'sukacita', a0_text: 'Selamat', a1_kind: 'umum', a1_text: ' ' }),
    )
    expect(r?.announcements).toEqual([{ kind: 'sukacita', text: 'Selamat' }])
    expect(applyStep(base, 4, fd({}))?.announcements).toEqual([])
    expect(applyStep(base, 4, fd({ a0_kind: 'iklan', a0_text: 'x' }))).toBeNull()
  })
  it('langkah pratinjau tidak mengubah isi; nilai berkas diabaikan', () => {
    expect(applyStep(base, 5, fd({}))).toEqual(base)
    const f = fd({})
    f.set('s0_theme', new File(['x'], 'x.txt'))
    expect(applyStep(base, 2, f)?.services[0].theme).toBe('')
  })
})

describe('clampStep', () => {
  it('di luar rentang atau bukan angka → 1', () => {
    expect(clampStep('3')).toBe(3)
    expect(clampStep(String(LAST_STEP))).toBe(LAST_STEP)
    for (const bad of ['0', '6', 'x', undefined, '2.5', '-1']) expect(clampStep(bad)).toBe(1)
    expect(WIZARD_STEPS).toHaveLength(5)
  })
})
