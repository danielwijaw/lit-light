import { connection } from 'next/server'
import { submitPrayerAction } from '@/app/doa/actions'
import { MintaDidoakan } from './MintaDidoakan'
import { PageHeader } from './PageHeader'

/** Formulir = halaman alur: tombol kembali + judul, seperti Ajukan pelayanan dan Pertama kali. */
export async function MintaDidoakanContent({ terima, galat }: { terima: boolean; galat?: string }) {
  await connection()
  return (
    <>
      <PageHeader title="Minta didoakan" />
      <MintaDidoakan terima={terima} galat={galat} action={submitPrayerAction} />
    </>
  )
}
