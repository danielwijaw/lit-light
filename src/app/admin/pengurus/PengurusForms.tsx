'use client'

import { useActionState } from 'react'
import { createStaffAction, resetStaffPasswordAction, type PengurusState } from './actions'

const INPUT = 'min-h-12 rounded-xl border border-primary/40 bg-white px-4'
const BTN = 'min-h-12 rounded-xl bg-primary px-6 font-semibold text-white'
const BTN_LIGHT = 'min-h-12 rounded-xl border border-primary/40 px-4'
const IDLE: PengurusState = { status: 'idle' }

function Secret({ password }: { password: string }) {
  return (
    <div role="status" className="rounded-xl bg-accent/20 p-4">
      <p>
        Sandi sementara (hanya tampil sekarang, salin dan berikan langsung ke orangnya):{' '}
        <code className="select-all font-mono text-lg font-semibold">{password}</code>
      </p>
      <p className="mt-1 text-sm">Ia akan diminta menggantinya saat masuk pertama.</p>
    </div>
  )
}

function Error({ state }: { state: PengurusState }) {
  return state.status === 'galat' ? (
    <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
      {state.pesan}
    </p>
  ) : null
}

export function CreateStaffForm() {
  const [state, action, pending] = useActionState(createStaffAction, IDLE)
  return (
    <form action={action} className="flex flex-col gap-4 rounded-2xl bg-card p-5">
      <h2 className="text-lg font-semibold">Buat akun baru</h2>
      <label className="flex flex-col gap-1">
        Nama lengkap
        <input name="name" required minLength={2} maxLength={80} className={INPUT} />
      </label>
      <label className="flex flex-col gap-1">
        Nama pengguna
        <input
          name="username"
          required
          minLength={3}
          maxLength={30}
          autoCapitalize="none"
          autoComplete="off"
          pattern="[A-Za-z0-9_.]+"
          className={INPUT}
        />
        <span className="text-sm text-muted">
          Huruf, angka, titik, garis bawah. Dipakai untuk masuk.
        </span>
      </label>
      <button type="submit" disabled={pending} className={BTN}>
        Buat akun
      </button>
      <Error state={state} />
      {state.status === 'dibuat' && (
        <>
          <p role="status">
            Akun <strong>{state.username}</strong> dibuat. Beri peran lewat layar Peran pengurus.
          </p>
          <Secret password={state.password} />
        </>
      )}
    </form>
  )
}

export function ResetPasswordForm({ userId, name }: { userId: string; name: string }) {
  const [state, action, pending] = useActionState(resetStaffPasswordAction, IDLE)
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="userId" value={userId} />
      <button
        type="submit"
        disabled={pending}
        aria-label={`Reset sandi ${name}`}
        className={BTN_LIGHT}
      >
        Reset sandi
      </button>
      <Error state={state} />
      {state.status === 'direset' && <Secret password={state.password} />}
    </form>
  )
}
