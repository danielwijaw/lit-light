import { headers } from 'next/headers'
import { getAuth } from './auth'

/** Sesi pengurus saat ini, atau null. Membaca cookie → harus di balik <Suspense>/rute dinamis. */
export async function getSession() {
  return getAuth().api.getSession({ headers: await headers() })
}
