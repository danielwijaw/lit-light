import { setChurchLogo } from '@/lib/data/church'
import { pickedFile, uploadImage } from './upload'

export type LogoError = 'format' | 'ukuran' | 'penyimpanan'

/**
 * Bagian logo dari formulir profil/wizard: berkas baru menggantikan logo; kotak "Pakai lambang pelita" melepasnya.
 * Mengembalikan kode galat bila unggahan ditolak (isian lain tetap tersimpan), `null` bila beres atau tak ada perubahan.
 */
export async function applyLogoForm(fd: FormData, userId: string): Promise<LogoError | null> {
  const file = pickedFile(fd.get('logo'))
  if (file) {
    const r = await uploadImage(file, 'logo', userId)
    if (!r.ok) return r.error
    await setChurchLogo(r.id)
  } else if (fd.get('logoRemove') === 'on') {
    await setChurchLogo(null)
  }
  return null
}
