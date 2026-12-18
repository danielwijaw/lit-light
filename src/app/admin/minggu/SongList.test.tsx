import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SongList } from './SongList'

describe('SongList', () => {
  it('lagu bernomor, satu baris kosong untuk lagu berikutnya, tombol hapus dan tambah', () => {
    const html = renderToStaticMarkup(
      <SongList name="s0_song" initial={['Hosana', 'Malam Kudus']} />,
    )
    expect(html).toContain('value="Hosana"')
    expect(html).toContain('value="Malam Kudus"')
    expect(html.match(/name="s0_song"/g)).toHaveLength(3)
    expect(html).toContain('aria-label="Hapus lagu 3"')
    expect(html).toContain('Tambah lagu')
  })
  it('tanpa lagu: satu baris kosong', () => {
    const html = renderToStaticMarkup(<SongList name="s1_song" initial={[]} />)
    expect(html.match(/name="s1_song"/g)).toHaveLength(1)
  })
})
