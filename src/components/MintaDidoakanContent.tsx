import { connection } from 'next/server'
import { submitPrayerAction } from '@/app/doa/actions'
import { getChurchProfile } from '@/lib/data/church'
import { MintaDidoakan } from './MintaDidoakan'

export async function MintaDidoakanContent({ terima, galat }: { terima: boolean; galat?: string }) {
  await connection()
  const church = await getChurchProfile()
  return (
    <MintaDidoakan
      churchName={church?.name ?? 'Lit Light'}
      terima={terima}
      galat={galat}
      action={submitPrayerAction}
    />
  )
}
