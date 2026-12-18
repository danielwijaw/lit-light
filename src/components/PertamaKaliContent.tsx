import { connection } from 'next/server'
import { getChurchProfile } from '@/lib/data/church'
import { getWelcome } from '@/lib/data/welcome'
import { submitGuestAction } from '@/app/pertama-kali/actions'
import { PertamaKali } from './PertamaKali'

export async function PertamaKaliContent({ terima, galat }: { terima: boolean; galat?: string }) {
  await connection()
  const [church, welcome] = await Promise.all([getChurchProfile(), getWelcome()])
  return (
    <PertamaKali
      churchName={church?.name ?? 'Lit Light'}
      greeterName={church?.greeterName || undefined}
      welcome={welcome}
      terima={terima}
      galat={galat}
      action={submitGuestAction}
    />
  )
}
