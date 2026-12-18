import { describe, expect, it } from 'vitest'
import { initialContent, parseWeekForm } from './form'

function fd(entries: Record<string, string>) {
  const f = new FormData()
  for (const [k, v] of Object.entries(entries)) f.set(k, v)
  return f
}

describe('parseWeekForm', () => {
  it('memetakan isian, memecah lagu per baris, membuang baris kosong', () => {
    const r = parseWeekForm(
      fd({
        liturgicalName: 'Minggu Adven IV',
        s0_label: 'Raya I',
        s0_time: '07:00',
        s0_theme: 'Terang',
        s0_songs: 'Lagu A\n\n  Lagu B  \n',
        s0_live: ' https://youtube.com/live/x ',
        s1_label: '', // slot kosong → dibuang
        s1_time: '09:30',
        a0_kind: 'sukacita',
        a0_text: ' Selamat ',
        a1_kind: 'umum',
        a1_text: '   ',
      }),
    )
    expect(r?.services).toHaveLength(1)
    expect(r?.services[0].songs).toEqual(['Lagu A', 'Lagu B'])
    expect(r?.services[0].livestreamUrl).toBe('https://youtube.com/live/x')
    expect(r?.announcements).toEqual([{ kind: 'sukacita', text: 'Selamat' }])
    expect(r?.liturgicalName).toBe('Minggu Adven IV')
  })
  it('tanpa ibadah, jam salah, atau tautan non-https → null', () => {
    expect(parseWeekForm(fd({}))).toBeNull()
    expect(parseWeekForm(fd({ s0_label: 'Raya', s0_time: '9.30' }))).toBeNull()
    expect(
      parseWeekForm(fd({ s0_label: 'Raya', s0_time: '09:30', s0_live: 'http://x.test' })),
    ).toBeNull()
    expect(
      parseWeekForm(fd({ s0_label: 'Raya', s0_time: '09:30', a0_kind: 'iklan', a0_text: 'x' })),
    ).toBeNull()
  })
  it('nilai berkas (bukan teks) diabaikan', () => {
    const f = fd({ s0_label: 'Raya', s0_time: '09:30' })
    f.set('s0_theme', new File(['x'], 'x.txt'))
    expect(parseWeekForm(f)?.services[0].theme).toBe('')
  })
})

describe('initialContent', () => {
  const routine = [
    { dayOfWeek: 0, startTime: '07:00', label: 'Raya I' },
    { dayOfWeek: 3, startTime: '19:00', label: 'Doa' },
  ]
  const filled = {
    liturgicalName: 'X',
    services: [
      {
        label: 'Raya',
        time: '09:30',
        theme: 'T',
        scriptureRef: 'Yoh 1',
        preacher: 'Pdt. A',
        livestreamUrl: 'https://youtube.com/x',
        songs: ['A'],
      },
    ],
    announcements: [{ kind: 'umum' as const, text: 'Hai' }],
    manualPages: [{ title: 'Renungan', body: 'Isi', image: null }],
  }

  it('draf yang ada dipakai apa adanya', () => {
    expect(initialContent(filled, filled, routine)).toBe(filled)
  })
  it('dari minggu lalu: kerangka saja', () => {
    const r = initialContent(null, filled, routine)
    expect(r.services[0]).toMatchObject({
      label: 'Raya',
      time: '09:30',
      preacher: 'Pdt. A',
      theme: '',
      songs: [],
    })
    expect(r.services[0].livestreamUrl).toBe('https://youtube.com/x')
    expect(r.announcements).toEqual([])
    expect(r.manualPages).toEqual([])
    expect(r.liturgicalName).toBe('')
  })
  it('tanpa minggu lalu: jadwal ibadah hari Minggu', () => {
    const r = initialContent(null, null, routine)
    expect(r.services).toEqual([expect.objectContaining({ label: 'Raya I', time: '07:00' })])
  })
  it('tanpa apa pun → kosong', () => {
    expect(initialContent(null, null, []).services).toEqual([])
  })
})
