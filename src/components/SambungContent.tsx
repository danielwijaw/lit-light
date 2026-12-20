import { connectDeviceAction } from '@/app/tautan/[token]/actions'
import { peekLink } from '@/lib/data/devices'
import { PageHeader, PageIntro } from './PageHeader'
import { BTN_PRIMARY, PAGE } from './ui'

/** Membuka tautan hanya memeriksa; perangkat baru tersambung setelah tombol ditekan. */
export async function SambungContent({ token }: { token: string }) {
  const valid = await peekLink(token)
  return (
    <main className="mx-auto max-w-[26.6667rem] pb-8 text-base">
      <PageHeader title="Sambungkan HP" />
      <div className={PAGE}>
        <PageIntro title="Sambungkan HP Anda" />
        {valid ? (
          <form action={connectDeviceAction} className="flex flex-col gap-4">
            <input type="hidden" name="token" value={token} />
            <p>
              Dengan menyambungkan HP ini, Anda bisa melihat jadwal pelayanan, menjawab bersedia
              atau berhalangan, dan mengisi tanggal Anda tidak bisa melayani. Tidak perlu kata
              sandi. Anda bisa memutuskan sambungan kapan saja.
            </p>
            <button type="submit" className={`${BTN_PRIMARY} self-start`}>
              Sambungkan HP ini
            </button>
          </form>
        ) : (
          <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
            Tautan ini sudah tidak berlaku (kedaluwarsa atau sudah dipakai). Minta tautan baru
            kepada pengurus gereja.
          </p>
        )}
      </div>
    </main>
  )
}
