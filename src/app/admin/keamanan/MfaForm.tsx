'use client'

import { useActionState } from 'react'
import { mfaAction, type MfaState } from './actions'

const INPUT = 'min-h-12 rounded-xl border border-primary/40 bg-white px-4'
const BTN = 'min-h-12 rounded-xl bg-primary px-6 font-semibold text-white'

const GALAT = {
  sandi: 'Kata sandi belum tepat.',
  kode: 'Kode belum tepat. Cek jam di HP, lalu coba kode yang baru.',
  masuk: 'Sesi berakhir. Silakan masuk lagi.',
}

/** Alur MFA: kata sandi → pindai QR + simpan kode cadangan → masukkan kode 6 angka. */
export function MfaForm({ enabled }: { enabled: boolean }) {
  const [state, action, pending] = useActionState(mfaAction, { status: 'idle' } as MfaState)
  const on = state.status === 'aktif' || (enabled && state.status !== 'mati')
  const error = state.galat && (
    <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
      {GALAT[state.galat]}
    </p>
  )

  if (state.status === 'pindai') {
    return (
      <form action={action} className="flex flex-col gap-4">
        <input type="hidden" name="intent" value="konfirmasi" />
        <p>1. Pindai kode ini dengan aplikasi autentikator (Google Authenticator, Authy, dll).</p>
        {/* eslint-disable-next-line @next/next/no-img-element -- data URI buatan server */}
        <img src={state.qr} alt="Kode QR untuk aplikasi autentikator" width={220} height={220} />
        <p className="text-base">
          Tidak bisa memindai? Ketik kunci ini: <code>{state.secret}</code>
        </p>
        <p>2. Simpan kode cadangan ini di tempat aman. Setiap kode hanya bisa dipakai sekali.</p>
        <ul className="grid grid-cols-2 gap-1 font-mono text-base">
          {state.codes?.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        <label className="flex flex-col gap-1">
          3. Masukkan kode 6 angka dari aplikasi
          <input
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            required
            className={INPUT}
          />
        </label>
        {error}
        <button type="submit" disabled={pending} className={BTN}>
          Aktifkan
        </button>
      </form>
    )
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <p className="rounded-xl bg-card p-4">
        Status: <strong>{on ? 'MFA aktif' : 'MFA belum aktif'}</strong>
      </p>
      {state.status === 'aktif' && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          MFA aktif. Mulai sekarang masuk meminta kode dari aplikasi.
        </p>
      )}
      {state.status === 'mati' && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          MFA dimatikan.
        </p>
      )}
      <input type="hidden" name="intent" value={on ? 'matikan' : 'mulai'} />
      <label className="flex flex-col gap-1">
        Kata sandi Anda
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={200}
          className={INPUT}
        />
      </label>
      {error}
      <button type="submit" disabled={pending} className={BTN}>
        {on ? 'Matikan MFA' : 'Aktifkan MFA'}
      </button>
    </form>
  )
}
