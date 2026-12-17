import { connectDeviceAction } from '@/app/tautan/[token]/actions'
import { peekLink } from '@/lib/data/devices'

/** Membuka tautan hanya memeriksa; perangkat baru tersambung setelah tombol ditekan. */
export async function SambungContent({ token }: { token: string }) {
  const valid = await peekLink(token)
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-6 py-16">
      <h1 className="text-3xl font-semibold text-primary">Sambungkan HP Anda</h1>
      {valid ? (
        <form action={connectDeviceAction} className="flex flex-col gap-4">
          <input type="hidden" name="token" value={token} />
          <p>
            Dengan menyambungkan HP ini, Anda bisa melihat jadwal pelayanan, menjawab bersedia atau
            berhalangan, dan mengisi tanggal Anda tidak bisa melayani. Tidak perlu kata sandi. Anda
            bisa memutuskan sambungan kapan saja.
          </p>
          <button
            type="submit"
            className="min-h-12 self-start rounded-xl bg-primary px-8 text-on-primary"
          >
            Sambungkan HP ini
          </button>
        </form>
      ) : (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          Tautan ini sudah tidak berlaku (kedaluwarsa atau sudah dipakai). Minta tautan baru kepada
          pengurus gereja.
        </p>
      )}
    </main>
  )
}
