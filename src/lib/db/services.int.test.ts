import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_BRANCHES } from '@/lib/mock/fixtures'
import { createMigratedTestDb } from '../../../tests/helpers/test-db'
import { seedDemo } from './seed'

const holder = vi.hoisted(() => ({ pool: undefined as unknown }))
vi.mock('@/lib/db/client', () => ({ getPool: () => holder.pool }))

let db: Awaited<ReturnType<typeof createMigratedTestDb>>
const PUSAT = DEMO_BRANCHES[0].id
const LAIN = DEMO_BRANCHES[1].id
const T0 = new Date('2026-12-17T03:00:00Z')

beforeAll(async () => {
  db = await createMigratedTestDb()
  holder.pool = db.pool
})
afterAll(() => db.close())
beforeEach(async () => {
  await db.pool.query('DELETE FROM service_requests')
  await db.pool.query('DELETE FROM service_types')
  await seedDemo(db.pool, { withAdmin: false })
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'false')
  vi.stubEnv('DATABASE_URL', 'postgresql://u:p@host.example/db')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
})

const type = {
  name: 'Baptis',
  description: 'd',
  leadDays: 7,
  checklist: ['KK', 'Surat'],
  questions: ['Nama anak'],
  kind: 'baptis' as const,
}
const input = {
  applicantName: 'Budi',
  wa: '6281234567890',
  details: 'x',
  answers: [{ q: 'Nama anak', a: 'Eka' }],
  preferredDate: '2027-01-03',
}

describe('pengajuan layanan di Postgres sungguhan', () => {
  it('jenis: buat, kembar (tanpa huruf besar/kecil), ubah, nonaktif, hapus, dipakai', async () => {
    const d = await import('@/lib/data/services')
    expect(await d.createType(PUSAT, type)).toBe('ok')
    expect(await d.createType(PUSAT, { ...type, name: 'BAPTIS' })).toBe('exists')
    expect(await d.createType(LAIN, type)).toBe('ok')
    const [t] = await d.listTypes(PUSAT)
    expect(await d.updateType(PUSAT, t.id, { ...type, name: 'Baptis Dewasa', leadDays: 30 })).toBe(
      'ok',
    )
    expect(await d.updateType(LAIN, t.id, type)).toBe('not_found')
    await d.createType(PUSAT, { ...type, name: 'Sidi' })
    const sidi = (await d.listTypes(PUSAT)).find((x) => x.name === 'Sidi')!
    expect(await d.updateType(PUSAT, sidi.id, { ...type, name: 'baptis dewasa' })).toBe('exists')
    expect(await d.setTypeActive(PUSAT, sidi.id, false)).toBe(true)
    expect((await d.listTypes(PUSAT, true)).map((x) => x.name)).toEqual(['Baptis Dewasa'])
    expect(await d.getType(LAIN, t.id)).toBeNull()
    expect(await d.getType(PUSAT, t.id)).toMatchObject({ leadDays: 30, checklist: ['KK', 'Surat'] })
    expect(await d.seedDefaultTypes(PUSAT)).toBeGreaterThanOrEqual(7)
    expect(await d.deleteType(PUSAT, sidi.id)).toBe('ok')
    expect(await d.deleteType(PUSAT, sidi.id)).toBe('not_found')
    const made = await d.createRequest(PUSAT, t.id, input, T0)
    expect(made.status).toBe('ok')
    expect(await d.deleteType(PUSAT, t.id)).toBe('in_use')
  })
  it('pengajuan: hash kode lacak, status publik tanpa data pribadi, alur, catatan, hapus berkala', async () => {
    const d = await import('@/lib/data/services')
    await d.createType(PUSAT, type)
    const [t] = await d.listTypes(PUSAT)
    const made = await d.createRequest(PUSAT, t.id, input, T0)
    if (made.status !== 'ok') throw new Error('gagal')
    const raw = await db.pool.query('SELECT token_hash, applicant_name FROM service_requests')
    expect(raw.rows[0].token_hash).toMatch(/^[0-9a-f]{64}$/)
    expect(raw.rows[0].token_hash).not.toBe(made.token)
    const pub = await d.getStatusByToken(made.token)
    expect(pub).toMatchObject({ typeName: 'Baptis', status: 'diajukan', scheduledOn: null })
    expect(JSON.stringify(pub)).not.toContain('Budi')
    expect(await d.getStatusByToken('salah')).toBeNull()
    expect(
      (await d.createRequest(PUSAT, '00000000-0000-4000-8000-000000000999', input, T0)).status,
    ).toBe('not_found')

    const [row] = await d.listRequests(PUSAT)
    expect(row).toMatchObject({
      applicantName: 'Budi',
      preferredDate: '2027-01-03',
      checklist: ['KK', 'Surat'],
      answers: input.answers,
    })
    expect(await d.listRequests(LAIN)).toEqual([])
    expect(await d.setRequestStatus(PUSAT, row.id, 'selesai', null)).toBe('bad_transition')
    expect(await d.setRequestStatus(LAIN, row.id, 'diverifikasi', null)).toBe('not_found')
    expect(await d.setRequestStatus(PUSAT, row.id, 'diverifikasi', null, T0)).toBe('ok')
    expect(await d.setRequestStatus(PUSAT, row.id, 'dijadwalkan', null)).toBe('need_date')
    expect(await d.setRequestStatus(PUSAT, row.id, 'dijadwalkan', '2027-01-10', T0)).toBe('ok')
    expect((await d.getStatusByToken(made.token))?.scheduledOn).toBe('2027-01-10')
    expect(await d.saveRequestNotes(PUSAT, row.id, 'sudah telepon', [1, 1, 0, 9])).toBe(true)
    expect(await d.saveRequestNotes(LAIN, row.id, 'x', [])).toBe(false)
    expect(await d.setRequestStatus(PUSAT, row.id, 'selesai', null, T0)).toBe('ok')
    expect(await d.getRequest(PUSAT, row.id)).toMatchObject({
      status: 'selesai',
      note: 'sudah telepon',
      checked: [0, 1],
    })
    expect(await d.getRequest(LAIN, row.id)).toBeNull()
    expect(await d.purgeExpiredRequests(new Date(T0.getTime() + 89 * 86_400_000))).toBe(0)
    expect(await d.purgeExpiredRequests(new Date(T0.getTime() + 91 * 86_400_000))).toBe(1)
  })
  it('throttle per cabang; antrean: berjalan terlama dulu, tertutup terbaru di belakang', async () => {
    const d = await import('@/lib/data/services')
    await d.createType(PUSAT, type)
    const [t] = await d.listTypes(PUSAT)
    for (let i = 0; i < 10; i++)
      await d.createRequest(
        PUSAT,
        t.id,
        { ...input, applicantName: `P${i}` },
        new Date(T0.getTime() + i),
      )
    expect((await d.createRequest(PUSAT, t.id, input, T0)).status).toBe('throttled')
    await d.createRequest(
      PUSAT,
      t.id,
      { ...input, applicantName: 'Baru' },
      new Date(T0.getTime() + 61_000),
    )
    const first = (await d.listRequests(PUSAT))[0]
    expect(first.applicantName).toBe('P0')
    await d.setRequestStatus(PUSAT, first.id, 'ditolak', null)
    const names = (await d.listRequests(PUSAT)).map((r) => r.applicantName)
    expect(names[0]).toBe('P1')
    expect(names.at(-1)).toBe('P0')
  })
  it('kolom tak punya NIK/KK; data lewat masa simpan dihapus 12 bulan bila tak pernah ditutup', async () => {
    const cols = await db.pool.query(
      "SELECT column_name FROM information_schema.columns WHERE table_name = 'service_requests'",
    )
    expect(
      cols.rows.map((c) => String(c.column_name)).filter((c) => /nik|kk|ktp/i.test(c)),
    ).toEqual([])
    const d = await import('@/lib/data/services')
    await d.createType(PUSAT, type)
    const [t] = await d.listTypes(PUSAT)
    await d.createRequest(PUSAT, t.id, input, T0)
    expect(await d.purgeExpiredRequests(new Date('2027-11-01T00:00:00Z'))).toBe(0)
    expect(await d.purgeExpiredRequests(new Date('2027-12-18T00:00:00Z'))).toBe(1)
  })
})

describe('selesai → data jemaat di Postgres sungguhan', () => {
  it('mengisi tanggal baptis hanya bila kosong; cabang lain & arsip tidak tersentuh; jemaat dihapus melepas tautan', async () => {
    const d = await import('@/lib/data/services')
    const members = await import('@/lib/data/members')
    const { memberFromForm } = await import('@/lib/members/schema')
    const make = async (name: string) => {
      const fd = new FormData()
      fd.set('fullName', name)
      const r = memberFromForm(fd)
      if (!r.success) throw new Error('tidak sah')
      const c = await members.createMember(PUSAT, r.data)
      if (!c.ok) throw new Error('gagal')
      return c.id
    }
    const [a, b] = [await make('Ani Satu'), await make('Budi Dua')]
    await d.createType(PUSAT, type)
    const [t] = await d.listTypes(PUSAT)
    expect(t.kind).toBe('baptis')
    const run = async (memberId: string, date: string) => {
      await d.createRequest(PUSAT, t.id, input, new Date(T0.getTime() + Math.random() * 1000))
      const row = (await d.listRequests(PUSAT)).find((r) => r.status === 'diajukan' && !r.memberId)!
      expect(row).toMatchObject({ kind: 'baptis', leadDays: 7 })
      await d.linkRequestMember(PUSAT, row.id, memberId)
      await d.setRequestStatus(PUSAT, row.id, 'diverifikasi', null, T0)
      await d.setRequestStatus(PUSAT, row.id, 'dijadwalkan', date, T0)
      await d.setRequestStatus(PUSAT, row.id, 'selesai', null, T0)
      return { id: row.id, applied: await d.applyCompletion(PUSAT, row.id, T0) }
    }
    const first = await run(a, '2027-01-10')
    expect(first.applied).toBe('filled')
    expect((await members.getMember(PUSAT, a))?.baptizedOn).toBe('2027-01-10')
    expect((await run(a, '2027-02-14')).applied).toBe('already')
    expect((await members.getMember(PUSAT, a))?.baptizedOn).toBe('2027-01-10')
    expect(await d.countNewRequests(PUSAT)).toBe(0)

    // jemaat diarsipkan di cabang itu tidak bisa diisi
    await members.archiveMember(PUSAT, b, { on: '2026-12-01', reason: 'pindah' })
    expect((await run(b, '2027-03-01')).applied).toBe('none')
    expect(await members.setMemberMilestone(LAIN, a, 'sidiOn', '2027-01-01')).toBe('not_found')

    // jemaat dihapus → tautan terlepas (ON DELETE SET NULL), pengajuan tetap
    await d.createRequest(PUSAT, t.id, input, new Date(T0.getTime() + 5000))
    expect(await d.countNewRequests(PUSAT)).toBe(1)
    const open = (await d.listRequests(PUSAT)).find((r) => r.status === 'diajukan')!
    await d.linkRequestMember(PUSAT, open.id, a)
    await members.deleteMember(PUSAT, a)
    expect((await d.getRequest(PUSAT, open.id))?.memberId).toBeNull()
  })
})
