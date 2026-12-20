import { connection } from 'next/server'
import { getChurchProfile } from '@/lib/data/church'
import { getSiteChrome } from '@/lib/data/site'
import { getRetention } from '@/lib/data/retention'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { RETENTION_DEFAULTS } from '@/lib/retention/schema'
import { PageIntro } from './PageHeader'
import { PublicHeader } from './PublicHeader'
import { H2, PAGE } from './ui'

/** Kebijakan Privasi (template): nama gereja diisi otomatis; masa simpan diambil dari konstanta kode. */
export async function PrivasiContent() {
  await connection()
  const [profile, site] = await Promise.all([getChurchProfile(), getSiteChrome()])
  const church = profile?.name ?? 'gereja kami'
  const branchId = await getPrimaryBranchId()
  const r = branchId ? await getRetention(branchId) : RETENTION_DEFAULTS
  return (
    <>
      <PublicHeader {...site} />
      <main className={PAGE}>
        <PageIntro title="Kebijakan Privasi" />
        <p>
          {church} menjaga data pribadi jemaat dan tamu sesuai UU No. 27 Tahun 2022 tentang
          Pelindungan Data Pribadi. Halaman ini menjelaskan dengan bahasa sederhana data apa yang
          kami simpan dan hak Anda.
        </p>

        <section className="flex flex-col gap-2">
          <h2 className={H2}>Data yang kami simpan</h2>
          <ul className="list-disc pl-6">
            <li>
              Data jemaat: nama, kontak, tanggal lahir, hubungan keluarga, yang diisi pengurus.
            </li>
            <li>Kartu tamu dan pengajuan layanan: yang Anda isi sendiri di formulir.</li>
            <li>Permohonan doa: bisa memuat hal yang sangat pribadi, termasuk kesehatan.</li>
            <li>Notifikasi: kode perangkat agar pengingat bisa dikirim, bila Anda mengizinkan.</li>
          </ul>
          <p>
            Kami <strong>tidak</strong> menyimpan NIK, nomor KK, atau salinan KTP.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className={H2}>Untuk apa dan siapa yang melihat</h2>
          <p>
            Data hanya dipakai untuk pelayanan gereja. Data pribadi tidak tampil di halaman publik
            kecuali Anda menyetujui tujuan tertentu, misalnya nama di daftar petugas atau ulang
            tahun di warta. Persetujuan bisa dicabut kapan saja. Untuk anak di bawah 18 tahun,
            persetujuan diberikan orang tua atau wali. Pengurus hanya melihat data sesuai tugasnya,
            dan perubahan data penting tercatat.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className={H2}>Berapa lama disimpan</h2>
          <ul className="list-disc pl-6">
            <li>
              Permohonan doa dihapus otomatis {r.prayerClosedDays} hari setelah ditutup, dan paling
              lama {r.prayerOpenMonths} bulan bila tidak ditutup.
            </li>
            <li>Kartu tamu dihapus otomatis setelah {r.guestMonths} bulan.</li>
            <li>
              Pengajuan layanan dihapus otomatis {r.requestClosedDays} hari setelah selesai, dan
              paling lama {r.requestOpenMonths} bulan bila tidak ditutup.
            </li>
            <li>
              Data jemaat disimpan selama Anda terdaftar, dan dihapus atau dianonimkan bila diminta.
            </li>
          </ul>
        </section>

        <section className="flex flex-col gap-2">
          <h2 className={H2}>Hak Anda</h2>
          <p>
            Anda berhak melihat, memperbaiki, meminta salinan, mencabut persetujuan, dan meminta
            data Anda dihapus. Sampaikan kepada pengurus {church}; permintaan kami proses dan kami
            kabari. Bila terjadi kebocoran data yang berisiko bagi Anda, kami akan memberi tahu Anda
            dan pihak berwenang dalam waktu yang diwajibkan hukum.
          </p>
        </section>
      </main>
    </>
  )
}
