import { expect, it } from 'vitest'
import type { MemberRow } from '@/lib/data/members'
import { subjectData } from './subject'

const member: MemberRow = {
  id: 'i',
  fullName: 'Budi',
  nickname: 'Bud',
  sex: 'L',
  birthDay: 1,
  birthMonth: 2,
  birthYear: 1990,
  wa: '62812',
  lifeStatus: 'hidup',
  baptizedOn: null,
  sidiOn: null,
  marriedOn: null,
  branchStatus: 'tetap',
  anonymizedAt: null,
  archive: null,
  household: { id: 'h', name: 'K', address: 'Jl. A' },
}
const kin = (fullName: string, subtype = 'kandung') => ({
  personId: 'p',
  edgeId: 'e',
  subtype,
  fullName,
})

it('memuat data orang itu, kerabat hanya nama + hubungan, persetujuan lengkap', () => {
  const out = subjectData(
    member,
    {
      parents: [kin('Ayah')],
      children: [kin('Anak', 'angkat')],
      spouses: [{ ...kin('Istri', 'menikah'), marriedOn: '2000-01-01' }],
      siblings: [{ personId: 'p', fullName: 'Adik' }],
      grandparents: [],
      grandchildren: [],
    },
    [
      {
        id: 'c',
        purpose: 'foto',
        method: 'lisan',
        grantedByName: null,
        grantedAt: '2026-01-01T00:00:00Z',
        withdrawnAt: null,
      },
    ],
    new Date('2026-12-17T00:00:00Z'),
  )
  expect(out.jemaat).toMatchObject({
    nama_lengkap: 'Budi',
    whatsapp: '62812',
    tanggal_lahir: { tahun: 1990 },
    rumah_tangga: { alamat: 'Jl. A' },
  })
  expect(out.keluarga.saudara).toEqual(['Adik'])
  expect(out.keluarga.pasangan[0]).toEqual({
    nama: 'Istri',
    status: 'menikah',
    tanggal_menikah: '2000-01-01',
  })
  expect(out.persetujuan[0]).toMatchObject({ tujuan: 'foto', ditarik: null })
  expect(out.diekspor_pada).toBe('2026-12-17T00:00:00.000Z')
  expect(JSON.stringify(out)).not.toContain('"id"')
})
it('tanpa rumah tangga dan tanpa WhatsApp → null', () => {
  const out = subjectData(
    { ...member, household: null, wa: '' },
    { parents: [], children: [], spouses: [], siblings: [], grandparents: [], grandchildren: [] },
    [],
    new Date(),
  )
  expect(out.jemaat.rumah_tangga).toBeNull()
  expect(out.jemaat.whatsapp).toBeNull()
})
