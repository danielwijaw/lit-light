import type { DeviceListItem } from '@/lib/data/devices'
import { createDeviceLinkAction, revokeDeviceAction } from './device-actions'

/** Perangkat jemaat (tanpa kata sandi). `link` hanya ada sebentar setelah tautan dibuat. */
export function DevicesSection({
  memberId,
  devices,
  link,
  wa,
}: {
  memberId: string
  devices: DeviceListItem[]
  link: string | null
  wa: string | null
}) {
  const text = `Shalom! Ini tautan untuk menyambungkan HP Anda ke jadwal pelayanan gereja. Buka dalam 7 hari: ${link}`
  const waHref = link ? `https://wa.me/${wa ?? ''}?text=${encodeURIComponent(text)}` : null
  return (
    <section id="perangkat" aria-labelledby="perangkat-h" className="flex flex-col gap-3">
      <h2 id="perangkat-h" className="text-xl font-semibold">
        HP jemaat (jadwal pelayanan)
      </h2>
      <p>
        Kirim tautan sekali pakai (berlaku 7 hari) agar jemaat bisa menjawab jadwal pelayanan dari
        HP-nya tanpa kata sandi. Tautan baru membatalkan tautan lama yang belum dipakai.
      </p>
      {link && waHref && (
        <div role="status" className="flex flex-col gap-2 rounded-xl bg-accent/20 p-4">
          <p>Tautan dibuat. Kirim sekarang (tidak akan ditampilkan lagi setelah 2 menit):</p>
          <a
            className="inline-flex min-h-12 items-center self-start rounded-xl bg-primary px-6 text-on-primary"
            href={waHref}
          >
            {wa ? 'Kirim lewat WhatsApp' : 'Buka WhatsApp'}
          </a>
          <p className="break-all text-sm">{link}</p>
        </div>
      )}
      <form action={createDeviceLinkAction}>
        <input type="hidden" name="memberId" value={memberId} />
        <button type="submit" className="min-h-12 rounded-xl border border-primary px-8">
          Buat tautan sambung HP
        </button>
      </form>
      {devices.length === 0 ? (
        <p>Belum ada HP yang tersambung.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {devices.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>HP tersambung sejak {d.createdAt.slice(0, 10)}</span>
              <form action={revokeDeviceAction}>
                <input type="hidden" name="memberId" value={memberId} />
                <input type="hidden" name="deviceId" value={d.id} />
                <button type="submit" className="min-h-12 px-3 underline">
                  Putuskan
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
