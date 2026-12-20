import { cacheLife, cacheTag } from 'next/cache'
import { listOtherBranches } from '@/lib/data/branches'
import { getChurchProfile } from '@/lib/data/church'
import { listMenu } from '@/lib/data/pages'

/** Identitas situs untuk header, footer, dan metadata: nama gereja bila ada, jika tidak "Lit Light" dengan lambang pelita bawaan. */
export async function getSiteChrome() {
  'use cache'
  cacheLife('hours')
  cacheTag('church', 'menu')
  const [church, menu, branches] = await Promise.all([
    getChurchProfile(),
    listMenu(),
    listOtherBranches(),
  ])
  return {
    churchName: church?.name ?? 'Lit Light',
    hasChurch: church !== null,
    tagline: church?.tagline ?? '',
    city: church?.city ?? '',
    address: church?.address ?? '',
    officeHours: church?.officeHours ?? '',
    officeWa: church?.officeWa ?? '',
    logoMediaId: church?.logoMediaId ?? null,
    menu,
    branches,
  }
}
export type SiteChrome = Awaited<ReturnType<typeof getSiteChrome>>
