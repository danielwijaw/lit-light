'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { isIos, urlBase64ToUint8Array } from '@/lib/push/client'
import { removeStaffSubscriptionAction, saveStaffSubscriptionAction } from './actions'

const noop = () => () => {}
const BTN = 'min-h-12 rounded-xl px-6 font-semibold'

/** Push ke perangkat ini untuk pengurus. Izin diminta hanya saat tombol ditekan, tidak pernah otomatis. */
export function StaffPushToggle({ publicKey }: { publicKey: string }) {
  const supported = useSyncExternalStore(
    noop,
    () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window,
    () => false,
  )
  const ios = useSyncExternalStore(
    noop,
    () => isIos(navigator.userAgent),
    () => false,
  )
  const standalone = useSyncExternalStore(
    noop,
    () => window.matchMedia('(display-mode: standalone)').matches,
    () => false,
  )
  const [subscribed, setSubscribed] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!supported) return
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setSubscribed(sub !== null))
      .catch(() => {})
  }, [supported])

  async function enable() {
    setBusy(true)
    setNote('')
    try {
      if ((await Notification.requestPermission()) !== 'granted') {
        setNote('Izin notifikasi tidak diberikan. Anda bisa mengubahnya di pengaturan peramban.')
        return
      }
      const reg = await navigator.serviceWorker.ready
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        }))
      const json = sub.toJSON()
      const r = await saveStaffSubscriptionAction({ endpoint: json.endpoint, keys: json.keys })
      if (r.ok) {
        setSubscribed(true)
        setNote('Notifikasi aktif di perangkat ini.')
      } else setNote('Perangkat ini belum bisa didaftarkan.')
    } catch {
      setNote('Notifikasi belum bisa diaktifkan di perangkat ini.')
    } finally {
      setBusy(false)
    }
  }

  async function disable() {
    setBusy(true)
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription()
      if (sub) {
        await removeStaffSubscriptionAction(sub.endpoint)
        await sub.unsubscribe()
      }
      setSubscribed(false)
      setNote('Notifikasi dimatikan di perangkat ini.')
    } finally {
      setBusy(false)
    }
  }

  if (ios && !standalone)
    return (
      <p role="note" className="rounded-2xl bg-card p-4">
        Di iPhone/iPad, notifikasi hanya bisa untuk aplikasi di Layar Utama. Ketuk Bagikan di
        Safari, pilih &ldquo;Tambah ke Layar Utama&rdquo;, lalu buka dari sana dan kembali ke
        halaman ini.
      </p>
    )
  if (!supported)
    return <p className="rounded-2xl bg-card p-4">Peramban ini belum mendukung notifikasi.</p>

  return (
    <div className="flex flex-col gap-3">
      {subscribed ? (
        <button
          type="button"
          disabled={busy}
          onClick={disable}
          className={`${BTN} border border-primary`}
        >
          Matikan notifikasi di perangkat ini
        </button>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={enable}
          className={`${BTN} bg-primary text-on-primary`}
        >
          Aktifkan notifikasi di perangkat ini
        </button>
      )}
      {note && (
        <p role="status" className="rounded-xl bg-accent/20 p-3">
          {note}
        </p>
      )}
    </div>
  )
}
