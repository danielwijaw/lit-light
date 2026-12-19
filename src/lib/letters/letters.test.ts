import { describe, expect, it } from 'vitest'
import { BUILTIN_FORMATS, getBuiltin } from './builtin'
import {
  emptyPlaceholders,
  fillTemplate,
  formatLongDate,
  paragraphs,
  type LetterVars,
} from './render'
import { PLACEHOLDER_RE, PLACEHOLDERS, templateFromForm, templateSchema } from './schema'

const VARS: LetterVars = {
  nama: 'Budi',
  pasangan: 'Sari',
  tanggal_baptis: '1 Januari 2020',
  tanggal_sidi: '',
  tanggal_nikah: '',
  gereja: 'GKI Contoh',
  kota: 'Bandung',
  tanggal_surat: '19 Desember 2026',
}
const valid = {
  kind: 'baptis',
  name: 'Baptis v3',
  title: 'Surat Baptis',
  body: 'Halo {{nama}} dan {{ gereja }}.',
  paper: 'A4',
  showLogo: true,
  signerTitle: 'Gembala',
}

describe('format bawaan', () => {
  it('semuanya sah menurut skema, idnya unik, dan hanya memakai penanda yang dikenal', () => {
    const ids = BUILTIN_FORMATS.map((f) => f.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const f of BUILTIN_FORMATS) {
      expect(templateSchema.safeParse(f).success, f.id).toBe(true)
      expect(f.builtin).toBe(true)
    }
    expect(getBuiltin('bawaan-baptis-v1')?.kind).toBe('baptis')
    expect(getBuiltin('tidak-ada')).toBeNull()
    for (const kind of ['baptis', 'sidi', 'nikah'])
      expect(BUILTIN_FORMATS.some((f) => f.kind === kind)).toBe(true)
  })
})

describe('render', () => {
  it('tanggal panjang bahasa Indonesia; kosong/tak sah → kosong', () => {
    expect(formatLongDate('2026-12-09')).toBe('9 Desember 2026')
    expect(formatLongDate(null)).toBe('')
    expect(formatLongDate('2026-13-01')).toBe('')
    expect(formatLongDate('bukan')).toBe('')
  })
  it('mengisi penanda (spasi dalam kurung boleh), yang kosong jadi kosong', () => {
    expect(fillTemplate('{{nama}} / {{ kota }} / {{tanggal_sidi}}', VARS)).toBe('Budi / Bandung / ')
  })
  it('mendeteksi penanda yang dipakai tapi datanya kosong', () => {
    expect(
      emptyPlaceholders('{{nama}} {{tanggal_sidi}} {{pasangan}} {{tanggal_sidi}}', VARS),
    ).toEqual(['tanggal_sidi'])
    expect(emptyPlaceholders('tanpa penanda', VARS)).toEqual([])
  })
  it('paragraf dipisah baris kosong', () => {
    expect(paragraphs('a\nb\n\n\n c \n\n')).toEqual(['a\nb', 'c'])
  })
  it('regex penanda tidak menahan state antar pemakaian', () => {
    expect([...'{{nama}}'.matchAll(PLACEHOLDER_RE)]).toHaveLength(1)
    expect([...'{{nama}}'.matchAll(PLACEHOLDER_RE)]).toHaveLength(1)
    expect(PLACEHOLDERS).toContain('tanggal_surat')
  })
})

describe('skema format', () => {
  it('menerima format sah', () => {
    expect(templateSchema.safeParse(valid).success).toBe(true)
  })
  it('menolak penanda tidak dikenal, kurung sisa, dan teks kosong/terlalu panjang', () => {
    for (const body of ['{{alamat}}', 'rusak {{nama}', 'sisa }} saja', '', 'x'.repeat(2001)])
      expect(templateSchema.safeParse({ ...valid, body }).success, body).toBe(false)
    expect(templateSchema.safeParse({ ...valid, name: '' }).success).toBe(false)
    expect(templateSchema.safeParse({ ...valid, paper: 'A3' }).success).toBe(false)
    expect(templateSchema.safeParse({ ...valid, kind: 'lain' }).success).toBe(false)
  })
  it('menolak deretan angka sepanjang NIK/KK', () => {
    expect(templateSchema.safeParse({ ...valid, body: 'NIK 3174 0123 4567 8901' }).success).toBe(
      false,
    )
  })
  it('dari formulir: kotak centang dan jabatan opsional', () => {
    const f = new FormData()
    for (const [k, v] of Object.entries({ ...valid, showLogo: undefined, signerTitle: undefined }))
      if (v !== undefined) f.set(k, String(v))
    const r = templateFromForm(f)
    expect(r.success && r.data.showLogo).toBe(false)
    expect(r.success && r.data.signerTitle).toBe('')
    f.set('showLogo', 'on')
    const on = templateFromForm(f)
    expect(on.success && on.data.showLogo).toBe(true)
  })
})
