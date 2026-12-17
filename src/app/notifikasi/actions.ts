'use server'

import { removeSubscription, upsertSubscription } from '@/lib/data/push'
import { getPrimaryBranchId } from '@/lib/data/weeks'
import { subscriptionSchema } from '@/lib/push/schema'

export type PushResult = { ok: true } | { ok: false; error: 'isian' | 'layanan' | 'ramai' }

/** Simpan langganan push publik (tanpa login). Endpoint & kunci tidak pernah di-log (AGENTS.md §4). */
export async function saveSubscriptionAction(input: unknown): Promise<PushResult> {
  const parsed = subscriptionSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'isian' }
  const branchId = await getPrimaryBranchId()
  if (!branchId) return { ok: false, error: 'layanan' }
  const r = await upsertSubscription(branchId, parsed.data)
  return r === 'ok' ? { ok: true } : { ok: false, error: 'ramai' }
}

/** Berhenti berlangganan. Selalu "berhasil" agar tidak membocorkan endpoint mana yang terdaftar. */
export async function removeSubscriptionAction(endpoint: unknown): Promise<PushResult> {
  if (typeof endpoint !== 'string' || endpoint.length > 500) return { ok: false, error: 'isian' }
  await removeSubscription(endpoint)
  return { ok: true }
}
