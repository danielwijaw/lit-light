// Penjadwal untuk self-hosted (Docker): membaca jadwal dari vercel.json (satu-satunya sumber jadwal, UTC seperti Vercel)
// dan memanggil rute cron aplikasi dengan CRON_SECRET. Mendukung `*`, `*/n`, angka, daftar `a,b`, dan rentang `a-b`.
import { readFile } from 'node:fs/promises'

const RANGES = [
  [0, 59],
  [0, 23],
  [1, 31],
  [1, 12],
  [0, 6],
] as const

function fieldMatches(field: string, value: number, [min, max]: readonly [number, number]) {
  return field.split(',').some((part) => {
    const [range, step] = part.split('/')
    const n = step === undefined ? 1 : Number(step)
    if (!Number.isInteger(n) || n < 1) return false
    let lo = min
    let hi = max
    if (range !== '*') {
      const [a, b] = range!.split('-')
      lo = Number(a)
      hi = b === undefined ? (step === undefined ? lo : max) : Number(b)
    }
    return value >= lo && value <= hi && (value - lo) % n === 0
  })
}

/** Apakah ekspresi cron 5 kolom (UTC) cocok dengan menit pada `date`. */
export function cronMatches(expr: string, date: Date): boolean {
  const f = expr.trim().split(/\s+/)
  if (f.length !== 5) return false
  const v = [
    date.getUTCMinutes(),
    date.getUTCHours(),
    date.getUTCDate(),
    date.getUTCMonth() + 1,
    date.getUTCDay(),
  ]
  return f.every((field, i) => fieldMatches(field, v[i]!, RANGES[i]!))
}

export type CronJob = { path: string; schedule: string }

/** Rute demo-reset hanya berlaku di deployment demo; selebihnya dijalankan semua. */
export function selectJobs(crons: CronJob[], demoMode: boolean): CronJob[] {
  return crons.filter((c) => demoMode || c.path !== '/api/cron/demo-reset')
}

/** Menit-menit (dalam satuan menit sejak epoch) setelah `last` sampai `current` inklusif; dibatasi 1 hari agar jam yang melompat tak memicu banjir. */
export function minutesBetween(last: number, current: number): number[] {
  const from = Math.max(last + 1, current - 1439)
  const out: number[] = []
  for (let m = from; m <= current; m++) out.push(m)
  return out
}

async function main() {
  const secret = process.env.CRON_SECRET
  if (!secret) throw new Error('CRON_SECRET belum diisi.')
  const base = process.env.CRON_BASE_URL ?? 'http://app:3000'
  const file = process.env.CRON_CONFIG ?? 'vercel.json'
  const { crons = [] } = JSON.parse(await readFile(file, 'utf8')) as { crons?: CronJob[] }
  const jobs = selectJobs(crons, process.env.DEMO_MODE === 'true')
  console.log(`Penjadwal aktif: ${jobs.map((j) => `${j.schedule} ${j.path}`).join(' | ')}`)

  // Timer bisa meleset; telusuri tiap menit sejak tick terakhir supaya tidak ada menit yang terlewat atau terpanggil dua kali.
  let last = Math.floor(Date.now() / 60_000)
  const tick = async () => {
    const current = Math.floor(Date.now() / 60_000)
    for (const at of minutesBetween(last, current)) {
      const when = new Date(at * 60_000)
      for (const job of jobs.filter((j) => cronMatches(j.schedule, when))) {
        try {
          const r = await fetch(base + job.path, {
            headers: { authorization: `Bearer ${secret}` },
            signal: AbortSignal.timeout(300_000),
          })
          console.log(`${when.toISOString()} ${job.path} -> ${r.status}`)
        } catch (e) {
          console.log(`${when.toISOString()} ${job.path} GAGAL: ${(e as Error).message}`)
        }
      }
    }
    last = current
  }
  setInterval(() => void tick(), 15_000)
}

if (import.meta.main) await main()
