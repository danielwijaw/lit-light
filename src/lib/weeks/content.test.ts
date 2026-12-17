import { describe, expect, it } from 'vitest'
import {
  addDays,
  copyToClipboard,
  isMonday,
  jakartaDate,
  jam,
  sundayLabel,
  weekContentSchema,
  weekStart,
  whatsappText,
} from './content'

const base = {
  liturgicalName: 'Minggu Adven IV',
  services: [
    {
      label: 'Ibadah Raya I',
      time: '07:00',
      theme: 'Terang di tengah gelap',
      scriptureRef: 'Yohanes 1:5',
      preacher: 'Pdt. Contoh',
      livestreamUrl: 'https://youtube.com/live/abc',
      songs: ['Terang Dunia', 'Kudus'],
    },
  ],
  announcements: [
    { kind: 'umum' as const, text: 'Latihan paduan suara Kamis.' },
    { kind: 'sukacita' as const, text: 'Kelahiran putra keluarga Contoh.' },
    { kind: 'dukacita' as const, text: 'Berpulangnya Opa Contoh.' },
  ],
}

describe('tanggal minggu (WIB)', () => {
  it('Senin dan Minggu jatuh di minggu yang sama', () => {
    // 2026-12-20 = Minggu → Senin = 2026-12-14
    expect(weekStart(new Date('2026-12-20T10:00:00+07:00'))).toBe('2026-12-14')
    expect(weekStart(new Date('2026-12-14T00:30:00+07:00'))).toBe('2026-12-14')
    expect(weekStart(new Date('2026-12-17T12:00:00+07:00'))).toBe('2026-12-14')
  })
  it('memakai zona WIB, bukan UTC (Minggu 23.30 UTC sudah Senin di WIB)', () => {
    expect(jakartaDate(new Date('2026-12-20T20:00:00Z'))).toBe('2026-12-21')
    expect(weekStart(new Date('2026-12-20T20:00:00Z'))).toBe('2026-12-21')
  })
  it('addDays melintasi bulan/tahun', () => {
    expect(addDays('2026-12-28', 6)).toBe('2027-01-03')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('isMonday', () => {
    expect(isMonday('2026-12-14')).toBe(true)
    expect(isMonday('2026-12-15')).toBe(false)
    expect(isMonday('bukan-tanggal')).toBe(false)
  })
  it('label Minggu & format jam', () => {
    expect(sundayLabel('2026-12-14')).toBe('Minggu, 20 Desember 2026')
    expect(jam('09:30')).toBe('09.30')
  })
})

describe('weekContentSchema', () => {
  it('menerima isi valid dan memberi default', () => {
    const r = weekContentSchema.parse({
      services: [{ label: 'Raya', time: '09:30', theme: '', scriptureRef: '', preacher: '' }],
    })
    expect(r.services[0].songs).toEqual([])
    expect(r.services[0].livestreamUrl).toBe('')
    expect(r.announcements).toEqual([])
  })
  it('menolak jam salah, tautan non-https, tanpa ibadah, teks terlalu panjang', () => {
    const svc = base.services[0]
    expect(
      weekContentSchema.safeParse({ ...base, services: [{ ...svc, time: '25:00' }] }).success,
    ).toBe(false)
    expect(
      weekContentSchema.safeParse({
        ...base,
        services: [{ ...svc, livestreamUrl: 'http://x.test' }],
      }).success,
    ).toBe(false)
    expect(
      weekContentSchema.safeParse({
        ...base,
        services: [{ ...svc, livestreamUrl: 'javascript:alert(1)' }],
      }).success,
    ).toBe(false)
    expect(weekContentSchema.safeParse({ ...base, services: [] }).success).toBe(false)
    expect(
      weekContentSchema.safeParse({
        ...base,
        announcements: [{ kind: 'umum', text: 'x'.repeat(301) }],
      }).success,
    ).toBe(false)
  })
})

describe('whatsappText', () => {
  it('tautan warta ditambahkan bila ada', () => {
    const w = weekContentSchema.parse(base)
    expect(whatsappText('G', '2026-12-14', w, [], 'https://g.id/warta/2026-12-14')).toContain(
      'Warta lengkap: https://g.id/warta/2026-12-14',
    )
    expect(whatsappText('G', '2026-12-14', w)).not.toContain('Warta lengkap')
  })
  it('petugas (yang berizin) ditambahkan sebelum kabar jemaat; tanpa petugas tidak ada bagiannya', () => {
    const w = weekContentSchema.parse(base)
    const t = whatsappText('G', '2026-12-14', w, [
      { roleName: 'Singer', names: ['Budi S.', 'Ani'] },
      { roleName: 'Kolektan', names: ['Cici'] },
    ])
    expect(t).toContain('*Petugas*\n• Singer: Budi S., Ani\n• Kolektan: Cici')
    expect(t.indexOf('*Petugas*')).toBeLessThan(t.indexOf('*Kabar jemaat*'))
    expect(whatsappText('G', '2026-12-14', w)).not.toContain('Petugas')
  })
  it('memuat semua bagian dengan format WhatsApp', () => {
    const t = whatsappText('Gereja Contoh', '2026-12-14', weekContentSchema.parse(base))
    expect(t).toContain('*Gereja Contoh*')
    expect(t).toContain('Minggu, 20 Desember 2026')
    expect(t).toContain('Minggu Adven IV')
    expect(t).toContain('*Ibadah Raya I* — pukul 07.00 WIB')
    expect(t).toContain('Tema: Terang di tengah gelap')
    expect(t).toContain('Ayat: Yohanes 1:5')
    expect(t).toContain('Pembicara: Pdt. Contoh')
    expect(t).toContain('Lagu: Terang Dunia, Kudus')
    expect(t).toContain('Ikut dari rumah: https://youtube.com/live/abc')
    expect(t).toContain('• Latihan paduan suara Kamis.')
    expect(t).toContain('• Sukacita: Kelahiran')
    expect(t).toContain('• Dukacita: Berpulangnya')
    expect(t.endsWith('Shalom.')).toBe(true)
  })
  it('melewati bagian kosong', () => {
    const t = whatsappText(
      'G',
      '2026-12-14',
      weekContentSchema.parse({
        services: [{ label: 'Raya', time: '09:30', theme: '', scriptureRef: '', preacher: '' }],
      }),
    )
    expect(t).not.toMatch(/Tema:|Ayat:|Pembicara:|Lagu:|Kabar jemaat|Ikut dari rumah/)
  })
})

describe('copyToClipboard', () => {
  it('berhasil, ditolak, atau clipboard tidak ada', async () => {
    const written: string[] = []
    expect(await copyToClipboard('x', { writeText: async (t) => void written.push(t) })).toBe(true)
    expect(written).toEqual(['x'])
    expect(
      await copyToClipboard('x', { writeText: async () => Promise.reject(new Error('no')) }),
    ).toBe(false)
    expect(await copyToClipboard('x', undefined)).toBe(false)
  })
})
