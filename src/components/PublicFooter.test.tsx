import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { fakeSite } from '../../tests/helpers/site'
import { PublicFooter } from './PublicFooter'

describe('PublicFooter', () => {
  it('identitas, kontak, dua kolom tautan, privasi', () => {
    const html = renderToStaticMarkup(<PublicFooter {...fakeSite} />)
    for (const t of ['GKI Contoh', 'Jl. Contoh No. 1', 'Kantor buka Senin–Jumat'])
      expect(html).toContain(t)
    expect(html).toContain('https://wa.me/6281234567890')
    for (const h of ['/warta', '/kalender', '/khotbah', '/ajukan', '/doa', '/keuangan', '/privasi'])
      expect(html).toContain(`href="${h}"`)
    expect(html).not.toContain('Cabang lain')
  })
  it('bagian yang kosong tidak tampil; tanpa cabang lain tidak ada baris cabang', () => {
    const bare = renderToStaticMarkup(
      <PublicFooter {...fakeSite} address="" officeHours="" officeWa="" branches={[]} />,
    )
    expect(bare).toContain('Kota Contoh') // tanpa alamat, kota tetap tampil
    expect(bare).not.toContain('WhatsApp kantor')
    expect(bare).not.toContain('Kantor buka')
    expect(bare).not.toContain('Cabang lain')
  })
  it('cabang lain: label + semua nama; daftar menaut ke Google Maps (alamat, tautan sendiri, atau nama)', () => {
    const html = renderToStaticMarkup(
      <PublicFooter
        {...fakeSite}
        branches={[
          { id: '1', name: 'Timur', address: 'Jl. Timur 5', mapsUrl: '' },
          { id: '2', name: 'Barat', address: '', mapsUrl: 'https://maps.app.goo.gl/abc' },
          { id: '3', name: 'Utara', address: '', mapsUrl: '' },
        ]}
      />,
    )
    expect(html).toContain('Cabang lain')
    expect(html).toContain('Timur  •  Barat  •  Utara')
    expect(html).toContain(
      'href="https://www.google.com/maps/search/?api=1&amp;query=Jl.%20Timur%205"',
    )
    expect(html).toContain('href="https://maps.app.goo.gl/abc"')
    expect(html).toContain('query=Utara')
    expect(html).toContain('Jl. Timur 5 · ')
    expect(html).toContain('rel="noopener noreferrer"')
  })
})
