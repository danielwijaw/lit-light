'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { removeSubscriptionAction, saveSubscriptionAction } from '@/app/notifikasi/actions'
import { isIos, urlBase64ToUint8Array } from '@/lib/push/client'
import { TOPIC_LABELS, TOPICS, type Topic } from '@/lib/push/schema'

const noop = () => () => {}
const MSG: Record<string, string> = {
  isian: 'Perangkat ini belum bisa didaftarkan.',
  layanan: 'Layanan ini belum aktif.',
  ramai: 'Sedang ramai. Coba lagi sebentar lagi.',
}

/** Atur notifikasi di perangkat ini. Meminta izin hanya saat tombol ditekan, tidak pernah otomatis. */
export function PushSettings({ publicKey }: { publicKey: string }) {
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
  const [topics, setTopics] = useState<Topic[]>(['renungan'])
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

  const toggle = (t: Topic) =>
    setTopics((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]))

  async function save(sub: PushSubscription) {
    const json = sub.toJSON()
    return saveSubscriptionAction({ endpoint: json.endpoint, keys: json.keys, topics })
  }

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
      const r = await save(sub)
      if (r.ok) {
        setSubscribed(true)
        setNote('Notifikasi aktif di perangkat ini.')
      } else setNote(MSG[r.error])
    } catch {
      setNote('Notifikasi belum bisa diaktifkan di perangkat ini.')
    } finally {
      setBusy(false)
    }
  }

  async function saveTopics() {
    setBusy(true)
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription()
      const r = sub ? await save(sub) : null
      setNote(r?.ok ? 'Pilihan tersimpan.' : r ? MSG[r.error] : 'Aktifkan dulu.')
    } finally {
      setBusy(false)
    }
  }

  async function disable() {
    setBusy(true)
    try {
      const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription()
      if (sub) {
        await removeSubscriptionAction(sub.endpoint)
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
        Di iPhone/iPad, notifikasi hanya bisa untuk aplikasi di Layar Utama. Ketuk tombol Bagikan di
        Safari, pilih &ldquo;Tambah ke Layar Utama&rdquo;, lalu buka aplikasi dari sana dan kembali
        ke halaman ini.
      </p>
    )
  if (!supported)
    return <p className="rounded-2xl bg-card p-4">Peramban ini belum mendukung notifikasi.</p>

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="flex flex-col gap-2">
        <legend className="font-semibold">Yang ingin saya terima</legend>
        {TOPICS.map((t) => (
          <label key={t} className="flex min-h-12 items-start gap-3">
            <input
              type="checkbox"
              className="mt-1 size-6"
              checked={topics.includes(t)}
              onChange={() => toggle(t)}
            />
            <span>
              <span className="font-semibold">{TOPIC_LABELS[t].title}</span>
              <br />
              <span className="text-sm">{TOPIC_LABELS[t].hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-3">
        {subscribed ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={saveTopics}
              className="min-h-12 rounded-xl bg-primary px-6 text-on-primary"
            >
              Simpan pilihan
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={disable}
              className="min-h-12 rounded-xl border border-primary px-6"
            >
              Matikan notifikasi
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={enable}
            className="min-h-12 rounded-xl bg-primary px-6 text-on-primary"
          >
            Aktifkan notifikasi
          </button>
        )}
      </div>
      {note && (
        <p role="status" className="rounded-xl bg-accent/20 p-3">
          {note}
        </p>
      )}
    </div>
  )
}
