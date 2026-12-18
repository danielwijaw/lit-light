import { getChurchProfile } from '@/lib/data/church'
import { publicBirthdays } from '@/lib/data/birthdays'
import { listBulletinPrayers } from '@/lib/data/prayer'
import { publicRoster } from '@/lib/data/roster'
import { getPrimaryBranchId, getPublishedWeek, listPublishedWeeks } from '@/lib/data/weeks'
import { addDays, isMonday } from '@/lib/weeks/content'
import { paginate, storySections } from '@/lib/weeks/story'

/**
 * Warta lengkap untuk gambar (story/OG). Tanpa cache bersama: petugas, ulang tahun, dan pokok doa
 * mengikuti persetujuan saat ini. `startsOn` kosong/tak sah → minggu terbit terbaru.
 */
export async function loadWarta(startsOn?: string) {
  const branchId = await getPrimaryBranchId()
  if (!branchId) return null
  const target =
    startsOn && isMonday(startsOn) ? startsOn : (await listPublishedWeeks(branchId, 1))[0]?.startsOn
  if (!target) return null
  const [church, published] = await Promise.all([
    getChurchProfile(),
    getPublishedWeek(branchId, target),
  ])
  if (!church || !published) return null
  const [roster, prayers, birthdays] = await Promise.all([
    publicRoster(branchId, addDays(target, 6)),
    listBulletinPrayers(branchId),
    publicBirthdays(branchId, target),
  ])
  const week = published.content
  return {
    church,
    startsOn: target,
    week,
    pages: paginate(storySections(week, { roster, prayers, birthdays })),
  }
}
