import { memberFromForm, type MemberInput } from './schema'
import { parseCsv } from './csv'

/** Kolom templat impor = kolom ekspor (hasil ekspor bisa diimpor lagi ke gereja lain). */
export const COLUMNS = [
  'nama_lengkap',
  'panggilan',
  'jenis_kelamin',
  'tanggal_lahir',
  'wa',
  'status_hidup',
  'status_cabang',
  'baptis',
  'sidi',
  'menikah',
  'rumah_tangga',
  'alamat',
] as const
export type Column = (typeof COLUMNS)[number]

export const MAX_ROWS = 500
export const MAX_CHARS = 200_000
export const TEMPLATE = `${COLUMNS.join(',')}\r\nBudi Santoso,Budi,L,1980-08-17,0812-3456-7890,hidup,tetap,2000-01-30,,2008-05-04,Keluarga Santoso,Jl. Contoh No. 1`

const FIELD_LABELS: Record<string, string> = {
  fullName: 'nama_lengkap',
  nickname: 'panggilan',
  sex: 'jenis_kelamin',
  birthDay: 'tanggal_lahir',
  birthMonth: 'tanggal_lahir',
  birthYear: 'tanggal_lahir',
  wa: 'wa',
  lifeStatus: 'status_hidup',
  branchStatus: 'status_cabang',
  baptizedOn: 'baptis',
  sidiOn: 'sidi',
  marriedOn: 'menikah',
  household: 'rumah_tangga',
}

/** Tanggal lahir sebagian: YYYY-MM-DD, YYYY-MM, YYYY, --MM-DD (tanpa tahun), atau DD/MM/YYYY. null = format tidak dikenal. */
export function parseBirth(v: string): { day: string; month: string; year: string } | null {
  const s = v.trim()
  if (s === '') return { day: '', month: '', year: '' }
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s)
  if (m) return { year: m[1], month: m[2], day: m[3] }
  m = /^(\d{4})-(\d{1,2})$/.exec(s)
  if (m) return { year: m[1], month: m[2], day: '' }
  m = /^(\d{4})$/.exec(s)
  if (m) return { year: m[1], month: '', day: '' }
  // ulang tahun tanpa tahun lahir (ISO: --MM-DD), dipakai juga oleh ekspor
  m = /^--(\d{1,2})-(\d{1,2})$/.exec(s)
  if (m) return { year: '', month: m[1], day: m[2] }
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s)
  if (m) return { day: m[1], month: m[2], year: m[3] }
  return null
}

/** Tanggal biasa: YYYY-MM-DD atau DD/MM/YYYY → YYYY-MM-DD ('' bila kosong, null bila format salah). */
export function parseDate(v: string): string | null {
  const s = v.trim()
  if (s === '' || /^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s)
  return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null
}

export type ImportRow = { line: number; input: MemberInput } | { line: number; errors: string[] }
export type ParsedImport = { rows: ImportRow[]; fatal: string | null }

/** Kunci pendeteksi duplikat: nama (tanpa beda huruf besar/spasi ganda) + bagian tanggal lahir. */
export const memberKey = (m: {
  fullName: string
  birthDay: number | null
  birthMonth: number | null
  birthYear: number | null
}) =>
  [
    m.fullName.trim().replace(/\s+/g, ' ').toLowerCase(),
    m.birthDay,
    m.birthMonth,
    m.birthYear,
  ].join('|')

/** Ubah teks CSV menjadi baris tervalidasi; galat per baris menyebut nomor baris di berkas dan nama kolomnya. */
export function parseMemberCsv(text: string): ParsedImport {
  if (text.length > MAX_CHARS)
    return { rows: [], fatal: 'Berkas terlalu besar (maksimal sekitar 200 KB).' }
  // nomor baris dihitung dari berkas asli, jadi baris kosong dibuang setelah diberi nomor
  const numbered = parseCsv(text).map((cells, i) => ({ cells, line: i + 1 }))
  const table = numbered.filter((r) => r.cells.some((c) => c.trim() !== ''))
  if (table.length === 0)
    return { rows: [], fatal: 'Belum ada isi. Tempel isi CSV atau pilih berkas.' }
  const header = table[0].cells.map((h) => h.trim().toLowerCase())
  if (!header.includes('nama_lengkap'))
    return { rows: [], fatal: 'Baris pertama harus judul kolom dan memuat "nama_lengkap".' }
  const unknown = header.filter((h) => h && !(COLUMNS as readonly string[]).includes(h))
  if (unknown.length)
    return {
      rows: [],
      fatal: `Kolom tidak dikenal: ${unknown.join(', ')}. Kolom yang dipakai: ${COLUMNS.join(', ')}.`,
    }
  if (table.length - 1 > MAX_ROWS)
    return { rows: [], fatal: `Terlalu banyak baris (maksimal ${MAX_ROWS} sekali impor).` }

  const rows = table.slice(1).map(({ cells, line }): ImportRow => {
    // ekspor menambah ' di depan sel yang diawali = + - @ (anti rumus Excel); impor membuangnya lagi
    const get = (c: Column) => (cells[header.indexOf(c)] ?? '').trim().replace(/^'(?=[=+\-@])/, '')
    const errors: string[] = []
    const birth = parseBirth(get('tanggal_lahir'))
    if (!birth)
      errors.push('tanggal_lahir: gunakan YYYY-MM-DD, YYYY-MM, YYYY, --MM-DD, atau DD/MM/YYYY')
    const dates = Object.fromEntries(
      (['baptis', 'sidi', 'menikah'] as const).map((c) => [c, parseDate(get(c))]),
    )
    for (const [c, v] of Object.entries(dates))
      if (v === null) errors.push(`${c}: gunakan YYYY-MM-DD atau DD/MM/YYYY`)
    if (errors.length) return { line, errors }

    const fd = new FormData()
    const set = (k: string, v: string) => fd.set(k, v)
    set('fullName', get('nama_lengkap'))
    set('nickname', get('panggilan'))
    set('sex', get('jenis_kelamin').toUpperCase())
    set('birthDay', birth!.day)
    set('birthMonth', birth!.month)
    set('birthYear', birth!.year)
    set('wa', get('wa'))
    set('lifeStatus', get('status_hidup').toLowerCase())
    set('branchStatus', get('status_cabang').toLowerCase())
    set('baptizedOn', dates.baptis ?? '')
    set('sidiOn', dates.sidi ?? '')
    set('marriedOn', dates.menikah ?? '')
    if (get('rumah_tangga')) {
      set('hh', 'new')
      set('hhName', get('rumah_tangga'))
      set('hhAddress', get('alamat'))
    }
    const r = memberFromForm(fd)
    if (r.success) return { line, input: r.data }
    const say = (is: (typeof r.error.issues)[number]) =>
      is.code === 'custom'
        ? is.message
        : is.code === 'too_small'
          ? 'wajib diisi'
          : is.code === 'too_big'
            ? 'terlalu panjang atau terlalu besar'
            : is.code === 'invalid_value'
              ? 'pilihan tidak dikenal'
              : 'isian tidak valid'
    const msgs = r.error.issues.map(
      (is) => `${FIELD_LABELS[String(is.path[0])] ?? 'baris'}: ${say(is)}`,
    )
    return { line, errors: [...new Set(msgs)] }
  })
  return { rows, fatal: null }
}
