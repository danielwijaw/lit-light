import { z } from 'zod'
import { normalizeWa } from '@/lib/guests/schema'
import { ymd } from '@/lib/ministry/schema'

export const REQUEST_STATUSES = [
  'diajukan',
  'diverifikasi',
  'dijadwalkan',
  'selesai',
  'ditolak',
] as const
export type RequestStatus = (typeof REQUEST_STATUSES)[number]
export const STATUS_LABELS: Record<RequestStatus, string> = {
  diajukan: 'Diajukan',
  diverifikasi: 'Diverifikasi',
  dijadwalkan: 'Dijadwalkan',
  selesai: 'Selesai',
  ditolak: 'Ditolak',
}
/** Alur status (spec §4.4): maju satu langkah, atau ditolak kapan saja sebelum selesai. */
export const NEXT_STATUS: Record<RequestStatus, readonly RequestStatus[]> = {
  diajukan: ['diverifikasi', 'ditolak'],
  diverifikasi: ['dijadwalkan', 'ditolak'],
  dijadwalkan: ['selesai', 'ditolak'],
  selesai: [],
  ditolak: [],
}
/** Jenis catatan: bila pengajuan selesai dan ditautkan ke jemaat, tanggal ini diisi di data jemaat. */
export const TYPE_KINDS = ['lainnya', 'baptis', 'sidi', 'nikah', 'anak'] as const
export type TypeKind = (typeof TYPE_KINDS)[number]
export const KIND_LABELS: Record<TypeKind, string> = {
  lainnya: 'Tidak mengubah data jemaat',
  baptis: 'Mengisi tanggal baptis',
  sidi: 'Mengisi tanggal sidi',
  nikah: 'Mengisi tanggal nikah',
  anak: 'Menambahkan anak ke family tree',
}
/** Jenis yang mengisi satu tanggal di data jemaat; `anak` memakai alur pratinjau tersendiri (D-73). */
export const KIND_FIELD = { baptis: 'baptizedOn', sidi: 'sidiOn', nikah: 'marriedOn' } as const

/** Pengajuan yang tanggal harapannya kurang dari lead time sejak diajukan. */
export function leadTimeShort(
  preferred: string | null,
  createdAt: string,
  leadDays: number,
): boolean {
  if (!preferred || leadDays <= 0) return false
  const earliest = Date.parse(createdAt.slice(0, 10)) + leadDays * 86_400_000
  return Date.parse(preferred) < earliest
}

export const isClosed = (s: RequestStatus) => s === 'selesai' || s === 'ditolak'

/** Batas global per cabang per menit (pengganti rate limit per IP agar IP tidak disimpan). */
export const REQUEST_THROTTLE_PER_MINUTE = 10

/** Tolak isian bebas yang memuat deretan angka sepanjang NIK/KK (16+ digit): data itu tidak boleh masuk (AGENTS.md §4). */
export const hasLongNumber = (s: string) => s.replace(/\D/g, '').length >= 16
const free = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .refine((v) => !hasLongNumber(v), 'jangan menulis nomor KTP/KK')

const lines = (max: number, item: number) =>
  z
    .string()
    .max(max * (item + 2))
    .transform((v) =>
      v
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    )
    .pipe(z.array(z.string().max(item)).max(max))

export const typeInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(300),
  leadDays: z.coerce.number().int().min(0).max(365),
  checklist: lines(12, 120),
  questions: lines(6, 120),
  kind: z.enum(TYPE_KINDS),
})
export type TypeInput = z.infer<typeof typeInputSchema>

export const typeFromForm = (fd: FormData) =>
  typeInputSchema.safeParse({
    name: fd.get('name') ?? '',
    description: fd.get('description') ?? '',
    leadDays: fd.get('leadDays') ?? '',
    checklist: fd.get('checklist') ?? '',
    questions: fd.get('questions') ?? '',
    kind: fd.get('kind') ?? 'lainnya',
  })

export type RequestInput = {
  applicantName: string
  wa: string
  details: string
  answers: { q: string; a: string }[]
  preferredDate: string | null
  /** Hanya untuk jenis `anak`: nama + tanggal lahir (tanpa kontak). */
  child?: { name: string; bornOn: string } | null
}

/** Formulir publik untuk satu jenis layanan; jumlah jawaban mengikuti pertanyaan jenis itu. */
export function requestFromForm(
  fd: FormData,
  questions: readonly string[],
  kind: TypeKind = 'lainnya',
): { success: true; data: RequestInput } | { success: false } {
  const wantsChild = kind === 'anak'
  const schema = z.object({
    applicantName: z.string().trim().min(1).max(80),
    wa: z
      .string()
      .max(25)
      .transform((v, ctx) => {
        const n = normalizeWa(v)
        if (!n) ctx.addIssue({ code: 'custom', message: 'nomor WhatsApp wajib dan harus benar' })
        return n ?? ''
      }),
    details: free(1000),
    answers: z.array(free(300)).length(questions.length),
    preferredDate: z.union([z.literal(''), ymd]).transform((v) => v || null),
    childName: wantsChild ? free(120).pipe(z.string().min(1)) : z.literal(''),
    childBornOn: wantsChild
      ? ymd.refine((d) => d <= new Date().toISOString().slice(0, 10))
      : z.literal(''),
    consent: z.literal(true),
  })
  const r = schema.safeParse({
    applicantName: fd.get('applicantName') ?? '',
    wa: fd.get('wa') ?? '',
    details: fd.get('details') ?? '',
    answers: questions.map((_, i) => fd.get(`a${i}`) ?? ''),
    preferredDate: fd.get('preferredDate') ?? '',
    childName: wantsChild ? (fd.get('childName') ?? '') : '',
    childBornOn: wantsChild ? (fd.get('childBornOn') ?? '') : '',
    consent: fd.get('consent') === 'on',
  })
  if (!r.success) return { success: false }
  const { applicantName, wa, details, answers, preferredDate } = r.data
  return {
    success: true,
    data: {
      applicantName,
      wa,
      details,
      answers: questions.map((q, i) => ({ q, a: answers[i] })),
      preferredDate,
      child: wantsChild ? { name: r.data.childName, bornOn: r.data.childBornOn } : null,
    },
  }
}

export const statusInputSchema = z.object({
  status: z.enum(REQUEST_STATUSES),
  scheduledOn: z.union([z.literal(''), ymd]).transform((v) => v || null),
})

/** Contoh jenis layanan (spec §4.4) yang bisa ditambahkan dengan satu tombol. */
export const DEFAULT_TYPES: TypeInput[] = [
  {
    name: 'Penyerahan Anak',
    kind: 'anak',
    description: 'Mempersembahkan anak kepada Tuhan di hadapan jemaat.',
    leadDays: 14,
    checklist: ['Orang tua jemaat/simpatisan', 'Akta kelahiran anak (dilihat, tidak diunggah)'],
    questions: ['Nama ayah dan ibu'],
  },
  {
    name: 'Baptis Anak',
    kind: 'baptis',
    description: 'Baptisan bagi anak dari keluarga jemaat.',
    leadDays: 30,
    checklist: [
      'Orang tua anggota jemaat',
      'Akta kelahiran anak (dilihat, tidak diunggah)',
      'Mengikuti bimbingan orang tua',
    ],
    questions: ['Nama anak dan tanggal lahir', 'Nama ayah dan ibu'],
  },
  {
    name: 'Baptis Dewasa',
    kind: 'baptis',
    description: 'Baptisan bagi yang percaya dan siap dibaptis.',
    leadDays: 30,
    checklist: ['Mengikuti pembinaan baptisan', 'Surat pengakuan iman'],
    questions: ['Sejak kapan beribadah di gereja ini'],
  },
  {
    name: 'Sidi / Katekisasi',
    kind: 'sidi',
    description: 'Pendaftaran katekisasi dan pengakuan percaya (sidi).',
    leadDays: 30,
    checklist: ['Sudah dibaptis', 'Mengikuti katekisasi sampai selesai'],
    questions: ['Tanggal dan tempat baptis'],
  },
  {
    name: 'Pemberkatan Nikah',
    kind: 'nikah',
    description: 'Pemberkatan pernikahan di gereja.',
    leadDays: 90,
    checklist: [
      'KTP kedua mempelai (dicek, tidak diunggah)',
      'KK kedua mempelai (dicek, tidak diunggah)',
      'Surat N1–N4 dari kelurahan',
      'Surat baptis/sidi',
      'Mengikuti konseling pranikah',
    ],
    questions: ['Nama calon mempelai pria dan wanita', 'Gereja asal masing-masing'],
  },
  {
    name: 'Atestasi (Pindah Gereja)',
    kind: 'lainnya',
    description: 'Surat keterangan keanggotaan untuk pindah gereja.',
    leadDays: 7,
    checklist: ['Data keanggotaan sudah dicek pengurus'],
    questions: ['Gereja tujuan'],
  },
  {
    name: 'Kunjungan / Doa',
    kind: 'lainnya',
    description: 'Permintaan kunjungan atau doa dari pengurus.',
    leadDays: 2,
    checklist: [],
    questions: ['Alamat atau tempat kunjungan', 'Pokok doa singkat'],
  },
  {
    name: 'Kedukaan',
    kind: 'lainnya',
    description: 'Pendampingan ibadah penghiburan dan pemakaman.',
    leadDays: 0,
    checklist: ['Keluarga dihubungi gembala'],
    questions: ['Nama yang berpulang', 'Waktu dan tempat yang diinginkan'],
  },
]
