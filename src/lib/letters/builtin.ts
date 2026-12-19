import type { LetterKind, Paper } from './schema'

export type LetterFormat = {
  id: string
  kind: LetterKind
  name: string
  title: string
  body: string
  paper: Paper
  showLogo: boolean
  signerTitle: string
  builtin: boolean
}

const b = (
  id: string,
  kind: LetterKind,
  name: string,
  title: string,
  body: string,
  paper: Paper = 'A4',
): LetterFormat => ({
  id,
  kind,
  name,
  title,
  body,
  paper,
  showLogo: true,
  signerTitle: 'Gembala Jemaat',
  builtin: true,
})

// Format bawaan: teks hangat dan singkat, bisa disalin lalu disesuaikan di `/admin/surat/format` (D-74).
export const BUILTIN_FORMATS: readonly LetterFormat[] = [
  b(
    'bawaan-baptis-v1',
    'baptis',
    'Baptis v1',
    'Surat Baptis',
    'Dengan ini kami menyatakan bahwa:\n\n{{nama}}\n\ntelah dibaptis pada {{tanggal_baptis}} di {{gereja}}, {{kota}}, dalam nama Bapa, Anak, dan Roh Kudus.\n\nSurat ini diberikan sebagai tanda baptisan, dengan doa agar yang bersangkutan terus bertumbuh dalam iman.',
  ),
  b(
    'bawaan-baptis-v2',
    'baptis',
    'Baptis v2 (piagam)',
    'Piagam Baptisan',
    'Dengan sukacita, {{gereja}} mencatat bahwa\n\n{{nama}}\n\nmenerima baptisan pada {{tanggal_baptis}}.\n\n"Siapa yang percaya dan dibaptis akan diselamatkan." (Markus 16:16)',
    'A5',
  ),
  b(
    'bawaan-sidi-v1',
    'sidi',
    'Sidi v1',
    'Surat Sidi',
    'Dengan ini kami menyatakan bahwa:\n\n{{nama}}\n\ntelah meneguhkan imannya dalam sidi pada {{tanggal_sidi}} di {{gereja}}, {{kota}}, dan diterima sebagai anggota penuh jemaat.',
  ),
  b(
    'bawaan-nikah-v1',
    'nikah',
    'Nikah v1',
    'Surat Pemberkatan Nikah',
    'Dengan ini kami menyatakan bahwa:\n\n{{nama}} dan {{pasangan}}\n\ntelah diberkati dalam pernikahan kudus pada {{tanggal_nikah}} di {{gereja}}, {{kota}}.\n\nKiranya Tuhan memberkati dan memelihara rumah tangga mereka.',
  ),
  b(
    'bawaan-nikah-v2',
    'nikah',
    'Nikah v2 (piagam)',
    'Piagam Pernikahan',
    '{{gereja}} mencatat dengan syukur pernikahan\n\n{{nama}} dan {{pasangan}}\n\npada {{tanggal_nikah}}.\n\n"Apa yang telah dipersatukan Allah, tidak boleh diceraikan manusia." (Matius 19:6)',
    'A5',
  ),
]

export const getBuiltin = (id: string) => BUILTIN_FORMATS.find((f) => f.id === id) ?? null
