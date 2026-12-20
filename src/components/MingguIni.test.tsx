import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { DEMO_CHURCH, DEMO_WEEK } from '@/lib/mock/fixtures'
import { weekContentSchema } from '@/lib/weeks/content'
import { MingguIni } from './MingguIni'

const week = weekContentSchema.parse({
  ...DEMO_WEEK,
  liturgicalName: 'Minggu Adven IV',
  announcements: [
    ...DEMO_WEEK.announcements,
    { kind: 'dukacita', text: 'Berpulangnya Opa Contoh.' },
  ],
})
const church = {
  name: DEMO_CHURCH.name,
  city: 'Kota Contoh',
  address: 'Jl. Contoh No. 1',
  officeHours: 'Senin–Jumat, 09.00–15.00',
  officeWa: '6281234567890',
  serviceTimes: DEMO_CHURCH.serviceTimes,
}
const props = { church, startsOn: '2026-12-14' }
const welcome = {
  dress: 'Bebas rapi',
  duration: '90 menit',
  kids: 'Kelas anak',
  access: 'Parkir luas',
}
const render = (p: Partial<Parameters<typeof MingguIni>[0]> = {}) =>
  renderToStaticMarkup(<MingguIni {...props} week={week} {...p} />)

describe('MingguIni', () => {
  it('header: nama + kota, Aa, menu dengan tautan tetap dan halaman menu', () => {
    const html = render({ menu: [{ slug: 'tentang', title: 'Tentang Kami' }] as never })
    expect(html).toContain('Kota Contoh')
    expect(html).toContain('Ukuran huruf')
    for (const h of ['/warta', '/kalender', '/khotbah', '/pengumuman', '/renungan', '/komsel'])
      expect(html).toContain(`href="${h}"`)
    expect(html).toContain('href="/tentang"')
  })

  it('papan: tanggal tanpa tahun, chip, tema, ubin jam, lagu bernomor, tombol', () => {
    const html = render()
    expect(html).toContain('Minggu, 20 Desember<')
    expect(html).toContain('Minggu Adven IV')
    expect(html).toContain('Terang yang tidak padam')
    expect(html).toContain('Yohanes 1:5, dibawakan Pdt. Contoh Satu')
    expect(html).toContain('aria-label="07.00"')
    expect(html).toContain('Ibadah Raya I')
    expect(html).toContain('Lagu pujian minggu ini')
    expect(html).toContain('Terang Dunia')
    expect(html).toContain('Petunjuk arah')
    expect(html).toContain('google.com/maps/search/?api=1&amp;query=Jl.%20Contoh%20No.%201')
    expect(html).toContain('Ikut dari rumah')
    expect(html).toContain('rel="noopener noreferrer"')
  })

  it('tanpa alamat dan tanpa siaran: tidak ada tombol di papan', () => {
    const noLive = weekContentSchema.parse({
      services: [{ label: 'Raya', time: '09:30', theme: '', scriptureRef: '', preacher: '' }],
    })
    const html = render({ church: { ...church, address: '' }, week: noLive })
    expect(html).not.toContain('Petunjuk arah')
    expect(html).not.toContain('Ikut dari rumah')
    expect(html).not.toContain('Lagu pujian')
    expect(html).toContain('aria-label="09.30"')
  })

  it('minggu belum terbit → jadwal rutin di panel jam, tanpa label internal', () => {
    const html = render({ week: null })
    expect(html).toContain('aria-label="19.00"')
    expect(html).toContain('Rabu, Doa Tengah Minggu')
    expect(html).not.toMatch(/belum diperbarui/i)
    expect(html).not.toContain('Kabar jemaat')
  })

  it('Baru pertama kali datang: 4 jawaban dari isian gereja; tanpa data → blok hilang', () => {
    const html = render({ welcome })
    for (const t of ['Pakaian', 'Bebas rapi', 'Lamanya', '90 menit', 'Anak', 'Parkir luas'])
      expect(html).toContain(t)
    expect(html).toContain('href="/pertama-kali"')
    expect(render()).not.toContain('Baru pertama kali datang?')
  })

  it('Pekan ini: hari singkat, jam, lokasi; kosong → blok hilang', () => {
    const html = render({
      agenda: [
        { id: 'e1', date: '2026-12-23', title: 'Doa malam', time: '19:00', location: 'Ruang doa' },
      ],
    })
    expect(html).toContain('Pekan ini')
    expect(html).toContain('>Rab<')
    expect(html).toContain('19.00, Ruang doa')
    expect(render()).not.toContain('Pekan ini')
  })

  it('Renungan hari ini: judul, ayat, kutipan, bagikan WA; tanpa renungan → hilang', () => {
    const html = render({
      devotional: {
        id: 'd1',
        title: 'Lampu kecil',
        verseRef: 'Matius 5:14',
        excerpt: 'Kutipan singkat.',
        speech: 'teks',
        waUrl: 'https://wa.me/?text=x',
      },
    })
    expect(html).toContain('Renungan hari ini')
    expect(html).toContain('href="/renungan/d1"')
    expect(html).toContain('Matius 5:14')
    expect(html).toContain('Kutipan singkat.')
    expect(html).toContain('Bagikan ke WA')
    expect(render()).not.toContain('Renungan hari ini')
  })

  it('Kabar jemaat: dukacita, sukacita, ulang tahun (izin); tanpa isi → hilang', () => {
    const html = render({ birthdays: ['Kak Dina', 'Oma Lies'] })
    expect(html).toContain('Turut berduka')
    expect(html).toContain('Berpulangnya Opa Contoh.')
    expect(html).toContain('Sukacita')
    expect(html).toContain('Berulang tahun pekan ini')
    expect(html).toContain('Kak Dina, Oma Lies')
    const only = render({ week: weekContentSchema.parse({ services: week.services }) })
    expect(only).not.toContain('Kabar jemaat')
  })

  it('komsel: jumlah dan kota; nol → kartu hilang, tautan melayani/didoakan tetap', () => {
    const html = render({ komselCount: 9 })
    expect(html).toContain('Ada 9 komsel di Kota Contoh')
    expect(html).toContain('href="/komsel"')
    const none = render()
    expect(none).not.toContain('Cari komsel terdekat')
    expect(none).toContain('Ingin ikut melayani')
    expect(none).toContain('wa.me/6281234567890?text=Halo%2C%20saya%20ingin%20ikut%20melayani')
    // tanpa WA kantor, ajakan melayani menuju pengajuan layanan
    expect(render({ church: { ...church, officeWa: '' } })).toContain('href="/ajukan"')
    expect(none).toContain('href="/doa"')
  })

  it('footer: alamat, jam kantor, WA kantor, keuangan, privasi; cabang lain hanya bila >1', () => {
    const html = render({
      branches: [
        { id: '1', name: 'Pusat', address: '', mapsUrl: '' },
        { id: '2', name: 'Timur', address: 'Jl. Timur 5', mapsUrl: '' },
      ],
    })
    expect(html).toContain('Jl. Contoh No. 1')
    expect(html).toContain('Kantor buka Senin–Jumat')
    expect(html).toContain('https://wa.me/6281234567890')
    expect(html).toContain('href="/keuangan"')
    expect(html).toContain('href="/privasi"')
    expect(html).toContain('Cabang lain')
    expect(html).toContain('Timur')
    expect(render({ branches: [] })).not.toContain('Cabang lain')
    const bare = render({
      church: { ...church, address: '', officeHours: '', officeWa: '', city: '' },
    })
    expect(bare).not.toContain('WhatsApp kantor')
    expect(bare).not.toContain('Kantor buka')
  })

  it('petugas hanya untuk pratinjau pengurus', () => {
    const html = render({ roster: [{ roleName: 'Singer', names: ['Budi S.', 'Ani'] }] })
    expect(html).toContain('Petugas Minggu ini')
    expect(html).toContain('Budi S., Ani')
    expect(render()).not.toContain('Petugas Minggu ini')
  })
})
