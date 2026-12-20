'use client'

import { Badge, Notice } from '@/components/admin/AdminPage'
import { BTN_PRIMARY } from '@/components/ui'
import { useActionState } from 'react'
import { mfaAction, type MfaState } from './actions'

const GALAT = {
  sandi: 'Kata sandi belum tepat.',
  kode: 'Kode belum tepat. Cek jam di HP, lalu coba kode yang baru.',
  masuk: 'Sesi berakhir. Silakan masuk lagi.',
}

/** Alur MFA: kata sandi → pindai QR + simpan kode cadangan → masukkan kode 6 angka. */
export function MfaForm({ enabled }: { enabled: boolean }) {
  const [state, action, pending] = useActionState(mfaAction, { status: 'idle' } as MfaState)
  const on = state.status === 'aktif' || (enabled && state.status !== 'mati')
  const error = state.galat && <Notice kind="error">{GALAT[state.galat]}</Notice>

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
          />
        </label>
        {error}
        <button type="submit" disabled={pending} className={`${BTN_PRIMARY} self-start`}>
          Aktifkan
        </button>
      </form>
    )
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <p>
        Status: <Badge tone={on ? 'ok' : 'warn'}>{on ? 'MFA aktif' : 'MFA belum aktif'}</Badge>
      </p>
      {state.status === 'aktif' && (
        <Notice kind="ok">MFA aktif. Mulai sekarang masuk meminta kode dari aplikasi.</Notice>
      )}
      {state.status === 'mati' && <Notice kind="ok">MFA dimatikan.</Notice>}
      <input type="hidden" name="intent" value={on ? 'matikan' : 'mulai'} />
      <label className="flex flex-col gap-1">
        Kata sandi Anda
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={200}
        />
      </label>
      {error}
      <button type="submit" disabled={pending} className={`${BTN_PRIMARY} self-start`}>
        {on ? 'Matikan MFA' : 'Aktifkan MFA'}
      </button>
    </form>
  )
}
