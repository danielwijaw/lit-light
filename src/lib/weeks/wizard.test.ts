import { describe, expect, it } from 'vitest'
import { weekContentSchema } from './content'
import { applyStep, clampStep, LAST_STEP, savesStep, WIZARD_STEPS } from './wizard'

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
  it('langkah 1: tema, ayat, pengkhotbah ikut; kolom yang tidak dikirim tidak mengosongkan isian', () => {
    const keep = applyStep(base, 1, fd({ s0_label: 'Raya I', s0_time: '07:00' }))
    expect(keep?.services[0]).toMatchObject({ theme: 'T1', scriptureRef: 'A 1:1', preacher: 'P1' })
    const r = applyStep(
      base,
      1,
      fd({
        s0_label: 'Raya I',
        s0_time: '07:00',
        s0_theme: 'Baru',
        s0_scripture: 'B 2:2',
        s0_preacher: 'Pdt. X',
        s1_label: 'Raya II',
        s1_time: '09:30',
        s1_theme: '',
      }),
    )
    expect(r?.services[0]).toMatchObject({
      theme: 'Baru',
      scriptureRef: 'B 2:2',
      preacher: 'Pdt. X',
      time: '07:00',
    })
    expect(r?.services[1].theme).toBe('')
    expect(
      applyStep(base, 1, fd({ s0_label: 'R', s0_time: '07:00', s0_theme: 'x'.repeat(121) })),
    ).toBeNull()
  })
  it('langkah 2: lagu per baris (kosong dibuang) dan tautan https', () => {
    const f = fd({ s0_live: ' https://youtu.be/abcdefghijk ' })
    for (const v of [' A ', '', 'B']) f.append('s0_song', v)
    const r = applyStep(base, 2, f)
    expect(r?.services[0].songs).toEqual(['A', 'B'])
    expect(r?.services[0].livestreamUrl).toBe('https://youtu.be/abcdefghijk')
    expect(r?.services[1].songs).toEqual([])
    expect(applyStep(base, 2, fd({ s0_live: 'http://x.test' }))).toBeNull()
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
  it('langkah tanpa isian tidak mengubah isi; nilai berkas diabaikan', () => {
    for (const n of [3, 6]) expect(applyStep(base, n, fd({}))).toEqual(base)
    expect(savesStep(1) && savesStep(2) && savesStep(4) && savesStep(5)).toBe(true)
    expect(savesStep(3) || savesStep(6) || savesStep(9)).toBe(false)
    const f = fd({ s0_label: 'Raya I', s0_time: '07:00' })
    f.set('s0_theme', new File(['x'], 'x.txt'))
    expect(applyStep(base, 1, f)?.services[0].theme).toBe('')
  })
})

describe('clampStep', () => {
  it('di luar rentang atau bukan angka → 1', () => {
    expect(clampStep('3')).toBe(3)
    expect(clampStep(String(LAST_STEP))).toBe(LAST_STEP)
    for (const bad of ['0', '7', 'x', undefined, '2.5', '-1']) expect(clampStep(bad)).toBe(1)
    expect(WIZARD_STEPS).toHaveLength(6)
  })

  describe('langkah 5: halaman manual', () => {
    const ID = '11111111-1111-4111-8111-111111111111'
    it('judul + isi tersimpan; slot kosong dilewati; tanpa foto → image null', () => {
      const r = applyStep(
        base,
        5,
        fd({
          m0_title: ' Sapaan ',
          m0_body: ' Shalom ',
          m1_title: '',
          m1_body: '',
          m2_title: 'B',
          m2_body: 'x',
        }),
      )
      expect(r?.manualPages).toEqual([
        { title: 'Sapaan', body: 'Shalom', image: null },
        { title: 'B', body: 'x', image: null },
      ])
      expect(r?.services).toEqual(base.services)
    })
    it('foto: mediaId + ukuran + deskripsi; "buang foto" dan "hapus halaman" dihormati', () => {
      const img = {
        m0_title: 'T',
        m0_body: '',
        m0_mediaId: ID,
        m0_width: '800',
        m0_height: '600',
        m0_alt: ' Jemaat ',
      }
      expect(applyStep(base, 5, fd(img))?.manualPages).toEqual([
        { title: 'T', body: '', image: { mediaId: ID, width: 800, height: 600, alt: 'Jemaat' } },
      ])
      expect(
        applyStep(base, 5, fd({ ...img, m0_body: 'x', m0_nofoto: 'on' }))?.manualPages,
      ).toEqual([{ title: 'T', body: 'x', image: null }])
      expect(applyStep(base, 5, fd({ ...img, m0_hapus: 'on' }))?.manualPages).toEqual([])
    })
    it('ditolak: tanpa judul, tanpa isi dan foto, foto tanpa deskripsi, id bukan uuid, terlalu panjang', () => {
      expect(applyStep(base, 5, fd({ m0_body: 'tanpa judul' }))).toBeNull()
      expect(applyStep(base, 5, fd({ m0_title: 'Judul saja' }))).toBeNull()
      const noAlt = { m0_title: 'T', m0_mediaId: ID, m0_width: '8', m0_height: '6' }
      expect(applyStep(base, 5, fd(noAlt))).toBeNull()
      expect(applyStep(base, 5, fd({ ...noAlt, m0_alt: 'a', m0_mediaId: '../x' }))).toBeNull()
      expect(applyStep(base, 5, fd({ m0_title: 'T', m0_body: 'x'.repeat(4001) }))).toBeNull()
    })
    it('kosong semua → mengosongkan halaman manual', () => {
      const withPage = { ...base, manualPages: [{ title: 'A', body: 'b', image: null }] }
      expect(applyStep(withPage, 5, fd({}))?.manualPages).toEqual([])
    })
  })
})
