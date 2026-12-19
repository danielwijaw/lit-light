'use client'

import { useActionState } from 'react'
import { changePasswordAction, type GantiSandiState } from './actions'

const INPUT = 'min-h-12 rounded-xl border border-primary/40 bg-white px-4'

export function GantiSandiForm() {
  const [state, action, pending] = useActionState(changePasswordAction, {
    status: 'idle',
  } as GantiSandiState)
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1">
        Kata sandi sekarang
        <input
          name="current"
          type="password"
          autoComplete="current-password"
          required
          maxLength={200}
          className={INPUT}
        />
      </label>
      <label className="flex flex-col gap-1">
        Kata sandi baru
        <input
          name="next"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          className={INPUT}
        />
        <span className="text-sm text-muted">
          Minimal 8 karakter. Pilih yang mudah Anda ingat tapi tidak mudah ditebak.
        </span>
      </label>
      <label className="flex flex-col gap-1">
        Ulangi kata sandi baru
        <input
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={128}
          className={INPUT}
        />
      </label>
      {state.status === 'galat' && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {state.pesan}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="min-h-12 rounded-xl bg-primary px-6 font-semibold text-white"
      >
        Simpan kata sandi baru
      </button>
    </form>
  )
}
