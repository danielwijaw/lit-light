'use server'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getAuth } from '@/lib/auth/auth'

const credentials = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(200),
})

const FAILED = '/admin/masuk?galat=1'

export async function signInAction(formData: FormData) {
  const parsed = credentials.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  })
  if (!parsed.success) redirect(FAILED)

  let ok = true
  try {
    await getAuth().api.signInEmail({ body: parsed.data, headers: await headers() })
  } catch {
    ok = false // pesan sengaja seragam: tidak membocorkan apakah email terdaftar
  }
  redirect(ok ? '/admin' : FAILED)
}

export async function signOutAction() {
  await getAuth().api.signOut({ headers: await headers() })
  redirect('/admin/masuk')
}
