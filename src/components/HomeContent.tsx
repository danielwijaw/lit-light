import { cacheLife, cacheTag } from 'next/cache'
import { connection } from 'next/server'
import { MingguIni } from './MingguIni'
import { occurrences } from '@/lib/calendar/events'
import { getChurchProfile } from '@/lib/data/church'
import { listBranches } from '@/lib/data/branches'
import { listPublishedDevotionals } from '@/lib/data/devotionals'
import { listEvents } from '@/lib/data/events'
import { listActiveKomsel } from '@/lib/data/komsel'
import { listMenu } from '@/lib/data/pages'
import { publicBirthdays } from '@/lib/data/birthdays'
import { getWelcome } from '@/lib/data/welcome'
import { getPrimaryBranchId, getPublishedWeek } from '@/lib/data/weeks'
import { getEnv } from '@/lib/env'
import { devotionalWhatsappText } from '@/lib/devotionals/schema'
import { speechText } from '@/lib/devotionals/speech'
import { excerpt } from '@/lib/home/format'
import { addDays, jakartaDate, weekStart } from '@/lib/weeks/content'

/**
 * Data beranda, di-cache dan di-revalidate per tag saat minggu diterbitkan (spec §5a).
 * `startsOn` ikut kunci cache, jadi berganti sendiri tiap minggu.
 */
export async function getHomeData(startsOn: string, today = jakartaDate(new Date())) {
  'use cache'
  cacheLife('days')
  cacheTag('home', 'menu', 'devotionals', 'church', 'komsel', 'calendar')
  const [church, branchId, menu, welcome, branches, komsel] = await Promise.all([
    getChurchProfile(),
    getPrimaryBranchId(),
    listMenu(),
    getWelcome(),
    listBranches(),
    listActiveKomsel(),
  ])
  if (branchId) cacheTag(`week:${branchId}`)
  const published = branchId ? await getPublishedWeek(branchId, startsOn) : null
  const [latest] = await listPublishedDevotionals(branchId, today, 1)
  const agenda = occurrences(await listEvents(branchId), today, addDays(startsOn, 6))
    .slice(0, 4)
    .map((o) => ({
      id: `${o.event.id}-${o.date}`,
      date: o.date,
      title: o.event.title,
      time: o.event.startTime,
      location: o.event.location,
    }))
  return {
    church,
    branchId,
    week: published?.content ?? null,
    menu,
    welcome: {
      dress: welcome.dress,
      duration: welcome.duration,
      kids: welcome.kids,
      access: welcome.access,
    },
    branches: branches.map((b) => b.name),
    komselCount: komsel.length,
    agenda,
    devotional: latest
      ? {
          id: latest.id,
          title: latest.title,
          verseRef: latest.verseRef,
          verseQuote: latest.verseQuote,
          excerpt: excerpt(latest.body),
          speech: speechText(latest),
        }
      : null,
  }
}

export async function HomeContent() {
  // Dirender saat diminta (bukan saat build): data bergantung pada database/mock dan tanggal hari ini.
  await connection()
  const startsOn = weekStart(new Date())
  const today = jakartaDate(new Date())
  const data = await getHomeData(startsOn, today)
  const { church, branchId, week } = data

  if (!church) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <h1 className="text-3xl font-semibold text-primary">Lit Light</h1>
        <p>Pelita kecil untuk gereja kecil. Situs ini belum diatur.</p>
      </main>
    )
  }

  // Ulang tahun diambil langsung (tanpa cache bersama) agar penarikan persetujuan berlaku seketika.
  const birthdays = branchId
    ? (await publicBirthdays(branchId, startsOn)).flatMap((d) => d.names)
    : []

  const devotional = data.devotional && {
    ...data.devotional,
    waUrl: `https://wa.me/?text=${encodeURIComponent(
      devotionalWhatsappText(
        church.name,
        data.devotional,
        `${getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/renungan/${data.devotional.id}`,
      ),
    )}`,
  }

  return (
    <MingguIni
      church={church}
      startsOn={startsOn}
      week={week}
      menu={data.menu}
      welcome={data.welcome}
      agenda={data.agenda}
      devotional={devotional}
      birthdays={birthdays}
      komselCount={data.komselCount}
      branches={data.branches}
    />
  )
}
