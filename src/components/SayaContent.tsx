import Link from 'next/link'
import {
  addBlockoutAction,
  disconnectAction,
  removeBlockoutAction,
  requestSwapAction,
  respondAction,
} from '@/app/saya/actions'
import { hasDevicePush, listBlockouts } from '@/lib/data/devices'
import { getMember } from '@/lib/data/members'
import { listMemberAssignments } from '@/lib/data/ministry'
import { currentDevice } from '@/lib/devices/cookie'
import { ASSIGNMENT_LABELS } from '@/lib/ministry/schema'
import { pushConfig } from '@/lib/push/send'
import { jakartaDate } from '@/lib/weeks/content'
import { SayaPush } from './SayaPush'
import { PageHeader, PageIntro } from './PageHeader'
import { BTN_PRIMARY, BTN_SECONDARY, CARD, H2, LINK, PAGE } from './ui'

const OK: Record<string, string> = {
  tersambung: 'HP ini sudah tersambung. Terima kasih!',
  accepted: 'Terima kasih, jawaban Anda tersimpan.',
  declined: 'Baik, pengurus akan mencari pengganti.',
  tukar: 'Permintaan tukar terkirim. Pengurus akan mencarikan pengganti dan memberi kabar.',
  berhalangan: 'Tanggal ditambahkan.',
  dibuka: 'Tanggal dihapus.',
  putus: 'Sambungan HP ini sudah diputus.',
}
const GALAT: Record<string, string> = {
  tautan:
    'Tautan tidak berlaku (kedaluwarsa atau sudah dipakai). Minta tautan baru kepada pengurus.',
  perangkat: 'HP ini belum tersambung. Minta tautan kepada pengurus.',
  isian: 'Isian belum tepat.',
  jadwal: 'Jadwal itu tidak dapat diubah lagi.',
  tanggal: 'Tanggal harus hari ini atau setelahnya, paling jauh satu tahun lagi.',
}
const TANGGAL = new Intl.DateTimeFormat('id-ID', {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const fmt = (d: string) => TANGGAL.format(new Date(`${d}T00:00:00Z`))

/** Halaman pribadi dari perangkat tersambung. Memuat data jemaat: dirender per permintaan, tidak pernah di-cache bersama. */
export async function SayaContent({ ok, galat }: { ok?: string; galat?: string }) {
  const device = await currentDevice()
  const member = device ? await getMember(device.branchId, device.memberId) : null
  const notices = (
    <>
      {ok && OK[ok] && (
        <p role="status" className="rounded-xl bg-accent/20 p-4">
          {OK[ok]}
        </p>
      )}
      {galat && GALAT[galat] && (
        <p role="alert" className="rounded-xl bg-red-100 p-4 text-red-900">
          {GALAT[galat]}
        </p>
      )}
    </>
  )
  if (!device || !member || member.archive || member.anonymizedAt) {
    return (
      <main className="mx-auto max-w-[26.6667rem] pb-8 text-base">
        <PageHeader title="Jadwal saya" />
        <div className={PAGE}>
          <PageIntro title="Jadwal saya" />
          {notices}
          <p>
            HP ini belum tersambung. Minta tautan dari pengurus gereja (biasanya lewat WhatsApp),
            lalu buka tautan itu di sini.
          </p>
          <Link className={LINK} href="/">
            Ke beranda
          </Link>
        </div>
      </main>
    )
  }

  const today = jakartaDate(new Date())
  const [mine, blocked, reminding] = await Promise.all([
    listMemberAssignments(device.memberId, today),
    listBlockouts(device.memberId, today),
    hasDevicePush(device.id),
  ])
  const push = pushConfig()
  const call = member.nickname || member.fullName.split(' ')[0]

  return (
    <main className="mx-auto max-w-[26.6667rem] pb-8 text-base">
      <PageHeader title="Jadwal saya" />
      <div className={`${PAGE} gap-[1.7778rem]`}>
        <PageIntro title={`Shalom, ${call}`} />
        {notices}
        <section aria-labelledby="jadwal" className="flex flex-col gap-3">
          <h2 id="jadwal" className={H2}>
            Jadwal pelayanan Anda
          </h2>
          {mine.length === 0 ? (
            <p>Belum ada jadwal untuk Anda.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {mine.map((a) => (
                <li key={a.id} className={`${CARD} flex flex-col gap-2`}>
                  <p className="text-lg font-semibold">{a.roleName}</p>
                  <p>
                    {fmt(a.serviceDate)} · {ASSIGNMENT_LABELS[a.status]}
                  </p>
                  {a.status !== 'swapped' && (
                    <form action={respondAction} className="flex flex-wrap gap-2">
                      <input type="hidden" name="id" value={a.id} />
                      <button type="submit" name="status" value="accepted" className={BTN_PRIMARY}>
                        Bersedia
                      </button>
                      <button
                        type="submit"
                        name="status"
                        value="declined"
                        className={BTN_SECONDARY}
                      >
                        Berhalangan
                      </button>
                    </form>
                  )}
                  {a.status !== 'swapped' &&
                    (a.swapRequested ? (
                      <p role="note">Permintaan tukar sudah dikirim ke pengurus.</p>
                    ) : (
                      <form action={requestSwapAction}>
                        <input type="hidden" name="id" value={a.id} />
                        <button type="submit" className={BTN_SECONDARY}>
                          Minta ditukar
                        </button>
                      </form>
                    ))}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="halangan" className="flex flex-col gap-3">
          <h2 id="halangan" className={H2}>
            Tanggal saya tidak bisa melayani
          </h2>
          {blocked.length > 0 && (
            <ul className="flex flex-col gap-1">
              {blocked.map((d) => (
                <li key={d} className="flex flex-wrap items-center justify-between gap-2">
                  <span>{fmt(d)}</span>
                  <form action={removeBlockoutAction}>
                    <input type="hidden" name="date" value={d} />
                    <button type="submit" className={BTN_SECONDARY}>
                      Hapus
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          <form action={addBlockoutAction} className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1">
              <span className="font-semibold">Tambah tanggal</span>
              <input
                type="date"
                name="date"
                min={today}
                required
                className="min-h-12 rounded-xl border border-primary/40 bg-card px-4"
              />
            </label>
            <button type="submit" className={BTN_PRIMARY}>
              Tambah
            </button>
          </form>
        </section>

        {push && (
          <section aria-labelledby="ingat" className="flex flex-col gap-3">
            <h2 id="ingat" className={H2}>
              Pengingat jadwal
            </h2>
            <p>Notifikasi 3 hari dan 1 hari sebelum Anda bertugas. Isinya hanya nama peran.</p>
            <SayaPush publicKey={push.publicKey} initial={reminding} />
          </section>
        )}

        <form action={disconnectAction}>
          <button type="submit" className={BTN_SECONDARY}>
            Putuskan sambungan HP ini
          </button>
        </form>
      </div>
    </main>
  )
}
