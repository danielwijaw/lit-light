import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { paginate } from '@/lib/pagination'
import { AdminPage, Badge, EmptyState, Flash, NoAccess, Notice, Panel } from './AdminPage'
import { AdminPagination } from './AdminPagination'
import { DataTable } from './DataTable'
import { Icon } from './icons'

const html = (n: React.ReactElement) => renderToStaticMarkup(n)

describe('AdminPage & Panel', () => {
  it('judul, deskripsi, tindakan, dan tautan kembali', () => {
    const h = html(
      <AdminPage
        title="Jemaat"
        description="Daftar"
        actions={<button>Baru</button>}
        back={{ href: '/admin', label: 'Beranda' }}
      >
        isi
      </AdminPage>,
    )
    expect(h).toContain('<h1')
    expect(h).toContain('Jemaat')
    expect(h).toContain('Daftar')
    expect(h).toContain('Baru')
    expect(h).toContain('href="/admin"')
    expect(h).toContain('max-w-[100rem]')
    expect(
      html(
        <AdminPage title="x" width="narrow">
          y
        </AdminPage>,
      ),
    ).toContain('max-w-5xl')
  })
  it('Panel: judul terhubung ke bagian; flush tanpa bantalan', () => {
    const h = html(
      <Panel title="Daftar" id="d" description="ket" actions={<i>aksi</i>} flush>
        isi
      </Panel>,
    )
    expect(h).toContain('aria-labelledby="d"')
    expect(h).toContain('id="d"')
    expect(h).not.toContain('p-5')
    expect(html(<Panel>polos</Panel>)).toContain('p-5')
  })
  it('pesan: error = alert, lainnya = status; Flash memakai kamus', () => {
    expect(html(<Notice kind="error">x</Notice>)).toContain('role="alert"')
    expect(html(<Notice>x</Notice>)).toContain('role="status"')
    const f = html(<Flash ok="a" galat="b" okMap={{ a: 'Oke' }} galatMap={{ b: 'Gagal' }} />)
    expect(f).toContain('Oke')
    expect(f).toContain('Gagal')
    expect(html(<Flash ok="zzz" galat="zzz" />)).toContain('Tersimpan.')
    expect(html(<Flash ok="zzz" okMap={{ default: 'Baku' }} />)).toContain('Baku')
    expect(html(<Flash galat="zzz" />)).toContain('Terjadi kesalahan.')
    expect(html(<Flash />)).toBe('')
  })
  it('NoAccess, EmptyState, Badge', () => {
    expect(html(<NoAccess title="Jemaat" />)).toContain('belum diizinkan membuka')
    expect(html(<NoAccess title="Jemaat">Khusus admin</NoAccess>)).toContain('Khusus admin')
    const e = html(
      <EmptyState title="Kosong" action={{ href: '/x', label: 'Tambah' }}>
        info
      </EmptyState>,
    )
    expect(e).toContain('Kosong')
    expect(e).toContain('href="/x"')
    expect(html(<EmptyState title="Kosong" />)).not.toContain('<a')
    expect(html(<Badge tone="ok">Terbit</Badge>)).toContain('bg-green-100')
    expect(html(<Badge>x</Badge>)).toContain('bg-soft')
  })
  it('ikon dekoratif', () => {
    expect(html(<Icon name="home" />)).toContain('aria-hidden="true"')
  })
})

describe('DataTable', () => {
  const rows = [{ id: '1', n: 'Andi', k: 'A' }]
  const cols = [
    { key: 'n', header: 'Nama', primary: true, cell: (r: (typeof rows)[number]) => r.n },
    { key: 'k', header: 'Kode', align: 'right' as const, cell: (r: (typeof rows)[number]) => r.k },
  ]
  it('tabel dengan caption, header kolom, dan label kartu untuk layar sempit', () => {
    const h = html(<DataTable caption="Daftar" columns={cols} rows={rows} rowKey={(r) => r.id} />)
    expect(h).toContain('<caption class="sr-only">Daftar</caption>')
    expect(h).toContain('scope="col"')
    expect(h).toContain('Andi')
    expect(h).toContain('md:hidden">Kode')
    expect(h).not.toContain('md:hidden">Nama') // kolom utama tanpa label
  })
  it('kosong → tampilkan elemen kosong bila ada', () => {
    expect(
      html(
        <DataTable
          caption="d"
          columns={cols}
          rows={[]}
          rowKey={(r) => r.id}
          empty={<p>Kosong</p>}
        />,
      ),
    ).toBe('<p>Kosong</p>')
    expect(html(<DataTable caption="d" columns={cols} rows={[]} rowKey={(r) => r.id} />)).toContain(
      '<table',
    )
  })
})

describe('AdminPagination', () => {
  const href = (p: number) => `/x?hal=${p}`
  const items = Array.from({ length: 95 }, (_, i) => i)
  it('ringkasan, nomor, halaman aktif, dan tautan sebelumnya/berikutnya', () => {
    const h = html(<AdminPagination paged={paginate(items, '3')} href={href} noun="jemaat" />)
    expect(h).toContain('Menampilkan 41–60 dari 95 jemaat')
    expect(h).toContain('aria-current="page"')
    expect(h).toContain('rel="prev"')
    expect(h).toContain('rel="next"')
    expect(h).toContain('href="/x?hal=2"')
    const big = Array.from({ length: 400 }, (_, i) => i)
    expect(html(<AdminPagination paged={paginate(big, '10')} href={href} />)).toContain('…')
  })
  it('halaman pertama/terakhir menonaktifkan panah; satu halaman tanpa nomor; kosong tanpa apa-apa', () => {
    expect(html(<AdminPagination paged={paginate(items, '1')} href={href} />)).not.toContain(
      'rel="prev"',
    )
    expect(html(<AdminPagination paged={paginate(items, '5')} href={href} />)).not.toContain(
      'rel="next"',
    )
    const one = html(<AdminPagination paged={paginate([1, 2], '1')} href={href} />)
    expect(one).toContain('Menampilkan 1–2 dari 2 data')
    expect(one).not.toContain('<nav')
    expect(html(<AdminPagination paged={paginate([], '1')} href={href} />)).toBe('')
  })
})
