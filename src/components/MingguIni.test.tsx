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
const props = {
  churchName: DEMO_CHURCH.name,
  tagline: DEMO_CHURCH.tagline,
  startsOn: '2026-12-14',
  routine: DEMO_CHURCH.serviceTimes,
}

describe('MingguIni', () => {
  it('tautan warta hanya bila minggu terbit', () => {
    expect(renderToStaticMarkup(<MingguIni {...props} week={week} />)).toContain('href="/warta"')
    expect(renderToStaticMarkup(<MingguIni {...props} week={null} />)).not.toContain(
      'href="/warta"',
    )
  })
  it('petugas hanya tampil bila ada', () => {
    const html = renderToStaticMarkup(
      <MingguIni
        {...props}
        week={week}
        roster={[{ roleName: 'Singer', names: ['Budi S.', 'Ani'] }]}
      />,
    )
    expect(html).toContain('Petugas Minggu ini')
    expect(html).toContain('Singer:')
    expect(html).toContain('Budi S., Ani')
    expect(renderToStaticMarkup(<MingguIni {...props} week={week} />)).not.toContain(
      'Petugas Minggu ini',
    )
  })
  it('menampilkan papan: tanggal, nama minggu, jam, tema, lagu, ikut dari rumah, kabar', () => {
    const html = renderToStaticMarkup(<MingguIni {...props} week={week} />)
    expect(html).toContain('Minggu, 20 Desember 2026')
    expect(html).toContain('Minggu Adven IV')
    expect(html).toContain('07.00')
    expect(html).toContain('Terang yang tidak padam')
    expect(html).toContain('Yohanes 1:5 · Pdt. Contoh Satu')
    expect(html).toContain('Terang Dunia, Kudus Kudus Kudus')
    expect(html).toContain('Ikut dari rumah')
    expect(html).toContain('rel="noopener noreferrer"')
    expect(html).toContain('Kabar jemaat')
    expect(html).toContain('Sukacita')
    expect(html).toContain('Dukacita')
    // ibadah pertama tanpa tautan live → hanya satu tombol
    expect(html.match(/Ikut dari rumah/g)).toHaveLength(1)
  })

  it('minggu belum terbit → jadwal rutin, tanpa label internal untuk publik', () => {
    const html = renderToStaticMarkup(<MingguIni {...props} week={null} />)
    expect(html).toContain('Jadwal ibadah rutin')
    expect(html).toContain('Doa Tengah Minggu')
    expect(html).toContain('Rabu')
    expect(html).not.toMatch(/belum diperbarui/i)
    expect(html).not.toContain('Kabar jemaat')
  })

  it('bagian kosong tidak dirender', () => {
    const minimal = weekContentSchema.parse({
      services: [{ label: 'Raya', time: '09:30', theme: '', scriptureRef: '', preacher: '' }],
    })
    const html = renderToStaticMarkup(<MingguIni {...props} tagline="" week={minimal} />)
    expect(html).not.toContain('Lagu:')
    expect(html).not.toContain('Ikut dari rumah')
    expect(html).toContain('09.30')
  })
})
