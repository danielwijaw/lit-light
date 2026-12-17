import { cacheLife, cacheTag } from 'next/cache'
import { connection } from 'next/server'
import { MingguIni } from './MingguIni'
import { getChurchProfile } from '@/lib/data/church'
import { listPublishedSermons } from '@/lib/data/sermons'
import { listActiveAnnouncements } from '@/lib/data/announcements'
import { listPublishedDevotionals } from '@/lib/data/devotionals'
import { listMenu } from '@/lib/data/pages'
import { getPrimaryBranchId, getPublishedWeek } from '@/lib/data/weeks'
import { publicRoster } from '@/lib/data/roster'
import { addDays, jakartaDate, weekStart } from '@/lib/weeks/content'

/**
 * Data beranda, di-cache dan di-revalidate per tag saat minggu diterbitkan (spec §5a).
 * `startsOn` ikut kunci cache, jadi berganti sendiri tiap minggu.
 */
export async function getHomeData(startsOn: string, today = jakartaDate(new Date())) {
  'use cache'
  cacheLife('days')
  cacheTag('home', 'menu', 'devotionals', 'announcements', 'sermons')
  const [church, branchId, menu] = await Promise.all([
    getChurchProfile(),
    getPrimaryBranchId(),
    listMenu(),
  ])
  if (branchId) cacheTag(`week:${branchId}`)
  const published = branchId ? await getPublishedWeek(branchId, startsOn) : null
  const [latest] = await listPublishedDevotionals(branchId, today, 1)
  const [sermon] = await listPublishedSermons(branchId, 1)
  const active = await listActiveAnnouncements(branchId, today, 3)
  return {
    church,
    branchId,
    week: published?.content ?? null,
    menu,
    sermon: sermon ? { id: sermon.id, title: sermon.title } : null,
    announcements: active.map((a) => ({ id: a.id, kind: a.kind, title: a.title })),
    devotional: latest ? { id: latest.id, title: latest.title, verseRef: latest.verseRef } : null,
  }
}

export async function HomeContent() {
  // Dirender saat diminta (bukan saat build): data bergantung pada database/mock dan tanggal hari ini.
  await connection()
  const startsOn = weekStart(new Date())
  const { church, branchId, week, menu, devotional, announcements, sermon } = await getHomeData(
    startsOn,
    jakartaDate(new Date()),
  )

  // Petugas diambil langsung (tanpa cache bersama) agar penarikan persetujuan berlaku seketika.
  const roster = branchId && week ? await publicRoster(branchId, addDays(startsOn, 6)) : []

  if (!church) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-3xl font-semibold text-primary">Lit Light</h1>
        <p>Pelita kecil untuk gereja kecil. Situs ini belum diatur.</p>
      </main>
    )
  }
  return (
    <MingguIni
      churchName={church.name}
      tagline={church.tagline}
      startsOn={startsOn}
      week={week}
      routine={church.serviceTimes}
      menu={menu}
      devotional={devotional}
      announcements={announcements}
      sermon={sermon}
      roster={roster}
    />
  )
}
