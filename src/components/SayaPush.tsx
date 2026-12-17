'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { removeDevicePushAction, saveDevicePushAction } from '@/app/saya/actions'
import { isIos, urlBase64ToUint8Array } from '@/lib/push/client'

const noop = () => () => {}

/** Pengingat jadwal di HP ini. Izin diminta hanya saat tombol ditekan. */
export function SayaPush({ publicKey, initial }: { publicKey: string; initial: boolean }) {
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
  const [on, setOn] = useState(initial)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (supported)
      navigator.serviceWorker
        .register('/sw.js', { scope: '/', updateViaCache: 'none' })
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
      const r = await saveDevicePushAction({ endpoint: json.endpoint, keys: json.keys })
      setOn(r.ok)
      setNote(r.ok ? 'Pengingat aktif di HP ini.' : 'Pengingat belum bisa diaktifkan.')
    } catch {
      setNote('Pengingat belum bisa diaktifkan di perangkat ini.')
    } finally {
      setBusy(false)
    }
  }

  async function disable() {
    setBusy(true)
    try {
      await removeDevicePushAction()
      setOn(false)
      setNote('Pengingat dimatikan di HP ini.')
    } finally {
      setBusy(false)
    }
  }

  if (ios && !standalone)
    return (
      <p role="note" className="rounded-2xl bg-card p-4">
        Di iPhone/iPad, notifikasi hanya bisa untuk aplikasi di Layar Utama. Tambahkan situs ini ke
        Layar Utama lewat tombol Bagikan di Safari, lalu buka dari sana.
      </p>
    )
  if (!supported)
    return <p className="rounded-2xl bg-card p-4">Peramban ini belum mendukung notifikasi.</p>
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        disabled={busy}
        onClick={on ? disable : enable}
        className="min-h-12 self-start rounded-xl bg-primary px-6 text-on-primary"
      >
        {on ? 'Matikan pengingat' : 'Aktifkan pengingat'}
      </button>
      {note && (
        <p role="status" className="rounded-xl bg-accent/20 p-3">
          {note}
        </p>
      )}
    </div>
  )
}
