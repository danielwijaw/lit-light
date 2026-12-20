import { z } from 'zod'
import { mapsLink } from '@/lib/home/format'

export const branchSchema = z.object({
  name: z.string().trim().min(1).max(80),
  address: z.string().trim().max(300),
  // Tautan peta hanya https (dibuka di tab baru oleh jemaat); kosong = dibuat otomatis dari alamat.
  mapsUrl: z.union([z.literal(''), z.url({ protocol: /^https$/ }).max(300)]),
})
export type BranchInput = z.output<typeof branchSchema>

export const branchFromForm = (f: FormData) =>
  branchSchema.safeParse({
    name: f.get('name') ?? '',
    address: f.get('address') ?? '',
    mapsUrl: String(f.get('mapsUrl') ?? '').trim(),
  })

/** Tautan peta untuk satu cabang: tautan buatan pengurus, jika tidak pencarian Google Maps dari alamat (atau nama). */
export function branchMapsUrl(b: { name: string; address: string; mapsUrl: string }): string {
  if (b.mapsUrl) return b.mapsUrl
  return mapsLink(b.address || b.name)
}
