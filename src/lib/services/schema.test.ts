import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TYPES,
  KIND_FIELD,
  leadTimeShort,
  hasLongNumber,
  isClosed,
  NEXT_STATUS,
  requestFromForm,
  statusInputSchema,
  typeFromForm,
} from './schema'

const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}

describe('alur status', () => {
  it('maju satu langkah atau ditolak; selesai/ditolak tertutup', () => {
    expect(NEXT_STATUS.diajukan).toEqual(['diverifikasi', 'ditolak'])
    expect(NEXT_STATUS.selesai).toEqual([])
    expect(isClosed('selesai') && isClosed('ditolak') && !isClosed('dijadwalkan')).toBe(true)
    expect(
      statusInputSchema.parse({ status: 'dijadwalkan', scheduledOn: '' }).scheduledOn,
    ).toBeNull()
    expect(statusInputSchema.safeParse({ status: 'x', scheduledOn: '' }).success).toBe(false)
  })
})

describe('nomor panjang (NIK/KK)', () => {
  it('16+ digit ditolak, nomor pendek dan tanggal boleh', () => {
    expect(hasLongNumber('3201 1234 5678 9012')).toBe(true)
    expect(hasLongNumber('0812-3456-7890')).toBe(false)
  })
})

describe('typeFromForm', () => {
  it('memecah baris, membuang kosong, membatasi jumlah', () => {
    const r = typeFromForm(
      form({
        name: ' Baptis ',
        description: '',
        leadDays: '30',
        checklist: 'A\n\n B \n',
        questions: 'Q1',
      }),
    )
    expect(r.success && r.data).toMatchObject({
      name: 'Baptis',
      leadDays: 30,
      checklist: ['A', 'B'],
      questions: ['Q1'],
    })
    expect(
      typeFromForm(form({ name: '', description: '', leadDays: '1', checklist: '', questions: '' }))
        .success,
    ).toBe(false)
    expect(
      typeFromForm(
        form({ name: 'x', description: '', leadDays: '999', checklist: '', questions: '' }),
      ).success,
    ).toBe(false)
    const many = Array.from({ length: 13 }, (_, i) => `s${i}`).join('\n')
    expect(
      typeFromForm(
        form({ name: 'x', description: '', leadDays: '1', checklist: many, questions: '' }),
      ).success,
    ).toBe(false)
  })
  it('contoh layanan lengkap dan sah', () => {
    expect(DEFAULT_TYPES.length).toBeGreaterThanOrEqual(8)
    for (const t of DEFAULT_TYPES) {
      expect(
        typeFromForm(
          form({
            name: t.name,
            description: t.description,
            leadDays: String(t.leadDays),
            checklist: t.checklist.join('\n'),
            questions: t.questions.join('\n'),
          }),
        ).success,
      ).toBe(true)
    }
  })
})

describe('requestFromForm', () => {
  const qs = ['Nama anak', 'Nama orang tua']
  const ok = { applicantName: 'Budi', wa: '0812 3456 7890', a0: 'Eka', a1: 'Budi', consent: 'on' }
  it('menerima isian sah; jawaban dipasangkan dengan pertanyaan', () => {
    const r = requestFromForm(
      form({ ...ok, preferredDate: '2027-01-10', details: 'Mohon pagi' }),
      qs,
    )
    expect(r.success && r.data).toMatchObject({
      applicantName: 'Budi',
      wa: '6281234567890',
      preferredDate: '2027-01-10',
      answers: [
        { q: 'Nama anak', a: 'Eka' },
        { q: 'Nama orang tua', a: 'Budi' },
      ],
    })
    expect(requestFromForm(form(ok), []).success).toBe(true)
  })
  it('menolak: tanpa persetujuan/WA sah/nama, nomor KTP, tanggal rusak', () => {
    expect(requestFromForm(form({ ...ok, consent: '' }), qs).success).toBe(false)
    expect(requestFromForm(form({ ...ok, wa: 'abc' }), qs).success).toBe(false)
    expect(requestFromForm(form({ ...ok, wa: '' }), qs).success).toBe(false)
    expect(requestFromForm(form({ ...ok, applicantName: '' }), qs).success).toBe(false)
    expect(requestFromForm(form({ ...ok, details: 'NIK 3201123456789012' }), qs).success).toBe(
      false,
    )
    expect(requestFromForm(form({ ...ok, a0: '3201123456789012' }), qs).success).toBe(false)
    expect(requestFromForm(form({ ...ok, preferredDate: 'kemarin' }), qs).success).toBe(false)
  })
})

describe('requestFromForm: jenis anak (D-73)', () => {
  const qs = ['Nama ayah dan ibu']
  const ok = {
    applicantName: 'Budi',
    wa: '0812 3456 7890',
    a0: 'Budi dan Ani',
    consent: 'on',
    childName: '  Eka Putra ',
    childBornOn: '2024-03-09',
  }
  it('nama + tanggal lahir anak wajib dan ikut tersimpan; jenis lain mengabaikannya', () => {
    const r = requestFromForm(form(ok), qs, 'anak')
    expect(r.success && r.data.child).toEqual({ name: 'Eka Putra', bornOn: '2024-03-09' })
    const other = requestFromForm(form(ok), qs, 'baptis')
    expect(other.success && other.data.child).toBeNull()
  })
  it('menolak: nama/tanggal kosong, tanggal di masa depan atau rusak, nomor KTP di nama', () => {
    for (const bad of [
      { childName: '' },
      { childBornOn: '' },
      { childBornOn: '2999-01-01' },
      { childBornOn: 'kemarin' },
      { childName: '3201123456789012' },
    ])
      expect(requestFromForm(form({ ...ok, ...bad }), qs, 'anak').success).toBe(false)
  })
})

describe('lead time dan jenis catatan', () => {
  it('tanggal harapan sebelum batas lead time ditandai', () => {
    expect(leadTimeShort('2027-01-05', '2026-12-17T03:00:00Z', 30)).toBe(true)
    expect(leadTimeShort('2027-02-01', '2026-12-17T03:00:00Z', 30)).toBe(false)
    expect(leadTimeShort(null, '2026-12-17T03:00:00Z', 30)).toBe(false)
    expect(leadTimeShort('2026-12-18', '2026-12-17T03:00:00Z', 0)).toBe(false)
  })
  it('jenis catatan memetakan ke kolom jemaat; contoh bernilai benar', () => {
    expect(KIND_FIELD).toEqual({ baptis: 'baptizedOn', sidi: 'sidiOn', nikah: 'marriedOn' })
    expect(DEFAULT_TYPES.find((t) => t.name === 'Pemberkatan Nikah')?.kind).toBe('nikah')
    expect(DEFAULT_TYPES.find((t) => t.name === 'Kedukaan')?.kind).toBe('lainnya')
  })
})
