'use server'

import { headers } from 'next/headers'
import { z } from 'zod'
import { getAuth } from '@/lib/auth/auth'
import { secretFromUri } from '@/lib/auth/mfa'
import { getSession } from '@/lib/auth/session'
import { recordAudit } from '@/lib/data/audit'
import { qrDataUrl } from '@/lib/giving/qris'

export type MfaState = {
  status: 'idle' | 'pindai' | 'aktif' | 'mati' | 'galat'
  qr?: string
  secret?: string
  codes?: string[]
  galat?: 'sandi' | 'kode' | 'masuk'
}

const password = z.string().min(1).max(200)
const code = z.string().regex(/^\d{6}$/)

/** Satu aksi untuk tiga langkah (mulai → konfirmasi kode → matikan); `intent` menentukan langkah. */
export async function mfaAction(prev: MfaState, formData: FormData): Promise<MfaState> {
  const session = await getSession()
  if (!session) return { status: 'galat', galat: 'masuk' }
  const api = getAuth().api
  const hdrs = await headers()
  const intent = formData.get('intent')

  if (intent === 'mulai') {
    const pw = password.safeParse(formData.get('password'))
    if (!pw.success) return { status: 'galat', galat: 'sandi' }
    try {
      const r = await api.enableTwoFactor({
        body: { password: pw.data, method: 'totp' },
        headers: hdrs,
      })
      if (r.method !== 'totp') return { status: 'galat', galat: 'sandi' }
      return {
        status: 'pindai',
        qr: qrDataUrl(r.totpURI),
        secret: secretFromUri(r.totpURI),
        codes: r.backupCodes,
      }
    } catch {
      return { status: 'galat', galat: 'sandi' }
    }
  }

  if (intent === 'konfirmasi') {
    const c = code.safeParse(formData.get('code'))
    if (!c.success) return { ...prev, galat: 'kode' }
    try {
      await api.verifyTOTP({ body: { code: c.data }, headers: hdrs })
    } catch {
      return { ...prev, galat: 'kode' }
    }
    await recordAudit({ actorUserId: session.user.id, action: 'auth.mfa_enabled' })
    return { status: 'aktif' }
  }

  if (intent === 'matikan') {
    const pw = password.safeParse(formData.get('password'))
    if (!pw.success) return { status: 'galat', galat: 'sandi' }
    try {
      await api.disableTwoFactor({ body: { password: pw.data }, headers: hdrs })
    } catch {
      return { status: 'galat', galat: 'sandi' }
    }
    await recordAudit({ actorUserId: session.user.id, action: 'auth.mfa_disabled' })
    return { status: 'mati' }
  }

  return prev
}
