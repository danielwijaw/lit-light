'use client'

import { Notice } from '@/components/admin/AdminPage'
import { ROW_BTN } from '@/components/admin/FormParts'
import { BTN_PRIMARY } from '@/components/ui'
import { useActionState } from 'react'
import { createStaffAction, resetStaffPasswordAction, type PengurusState } from './actions'

const IDLE: PengurusState = { status: 'idle' }

function Secret({ password }: { password: string }) {
  return (
    <div
      role="status"
      className="rounded-xl border border-green-300 bg-green-50 px-4 py-3 text-green-900"
    >
      <p>
        Sandi sementara (hanya tampil sekarang, salin dan berikan langsung ke orangnya):{' '}
        <code className="select-all font-mono text-lg font-semibold">{password}</code>
      </p>
      <p className="mt-1 text-sm">Ia akan diminta menggantinya saat masuk pertama.</p>
    </div>
  )
}

function Error({ state }: { state: PengurusState }) {
  return state.status === 'galat' ? <Notice kind="error">{state.pesan}</Notice> : null
}

export function CreateStaffForm() {
  const [state, action, pending] = useActionState(createStaffAction, IDLE)
  return (
    <form action={action} className="form-grid">
      <label className="flex flex-col gap-1">
        Nama lengkap
        <input name="name" required minLength={2} maxLength={80} />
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
        />
        <span className="text-sm text-muted">
          Huruf, angka, titik, garis bawah. Dipakai untuk masuk.
        </span>
      </label>
      <div>
        <button type="submit" disabled={pending} className={BTN_PRIMARY}>
          Buat akun
        </button>
      </div>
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
        className={ROW_BTN}
      >
        Reset sandi
      </button>
      <Error state={state} />
      {state.status === 'direset' && <Secret password={state.password} />}
    </form>
  )
}
