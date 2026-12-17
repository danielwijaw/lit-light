import type { ConsentView, FamilyView } from '@/lib/data/family'
import type { MemberRow } from '@/lib/data/members'

/**
 * Salinan data satu jemaat untuk hak akses subjek data (UU PDP): hanya data orang itu sendiri. Kerabat disebut
 * dengan nama dan jenis hubungan (bagian dari data keluarganya), tanpa kontak atau tanggal lahir mereka.
 */
export function subjectData(
  member: MemberRow,
  family: FamilyView,
  consents: ConsentView[],
  at: Date,
) {
  const kin = (xs: { fullName: string }[]) => xs.map((k) => k.fullName)
  return {
    diekspor_pada: at.toISOString(),
    jemaat: {
      nama_lengkap: member.fullName,
      panggilan: member.nickname,
      jenis_kelamin: member.sex,
      tanggal_lahir: { hari: member.birthDay, bulan: member.birthMonth, tahun: member.birthYear },
      whatsapp: member.wa || null,
      status_hidup: member.lifeStatus,
      status_cabang: member.branchStatus,
      baptis: member.baptizedOn,
      sidi: member.sidiOn,
      menikah: member.marriedOn,
      rumah_tangga: member.household
        ? { nama: member.household.name, alamat: member.household.address }
        : null,
    },
    keluarga: {
      orang_tua: family.parents.map((k) => ({ nama: k.fullName, hubungan: k.subtype })),
      pasangan: family.spouses.map((k) => ({
        nama: k.fullName,
        status: k.subtype,
        tanggal_menikah: k.marriedOn ?? null,
      })),
      anak: family.children.map((k) => ({ nama: k.fullName, hubungan: k.subtype })),
      saudara: kin(family.siblings),
    },
    persetujuan: consents.map((c) => ({
      tujuan: c.purpose,
      cara: c.method,
      oleh: c.grantedByName,
      diberikan: c.grantedAt,
      ditarik: c.withdrawnAt,
    })),
  }
}
