import { afterEach, describe, expect, it, vi } from 'vitest'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  const d = await import('./services')
  d.resetMockServices()
  return d
}
afterEach(() => vi.unstubAllEnvs())
const T0 = new Date('2026-12-17T03:00:00Z')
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
  details: '',
  answers: [{ q: 'Nama anak', a: 'Eka' }],
  preferredDate: null,
}

describe('jenis layanan (mock)', () => {
  it('buat, nama kembar ditolak, ubah, nonaktif tak muncul di publik, hapus', async () => {
    const d = await load()
    expect(await d.createType('b1', type)).toBe('ok')
    expect(await d.createType('b1', { ...type, name: 'baptis' })).toBe('exists')
    expect(await d.createType('b2', type)).toBe('ok')
    const [t] = await d.listTypes('b1')
    expect(t).not.toHaveProperty('branchId')
    expect(await d.updateType('b1', t.id, { ...type, name: 'Baptis Dewasa' })).toBe('ok')
    expect(await d.updateType('b2', t.id, type)).toBe('not_found')
    await d.createType('b1', { ...type, name: 'Sidi' })
    const sidi = (await d.listTypes('b1')).find((x) => x.name === 'Sidi')!
    expect(await d.updateType('b1', sidi.id, { ...type, name: 'baptis dewasa' })).toBe('exists')
    expect(await d.setTypeActive('b1', t.id, false)).toBe(true)
    expect(await d.setTypeActive('b2', t.id, false)).toBe(false)
    expect((await d.listTypes('b1', true)).map((x) => x.name)).toEqual(['Sidi'])
    expect(await d.getType('b2', t.id)).toBeNull()
    expect(await d.deleteType('b1', sidi.id)).toBe('ok')
    expect(await d.deleteType('b1', sidi.id)).toBe('not_found')
  })
  it('contoh layanan ditambahkan sekali saja', async () => {
    const d = await load()
    const n = await d.seedDefaultTypes('b1')
    expect(n).toBeGreaterThanOrEqual(8)
    expect(await d.seedDefaultTypes('b1')).toBe(0)
  })
})

describe('pengajuan (mock)', () => {
  it('buat → status lacak tanpa data pribadi → alur status → tutup mempercepat hapus', async () => {
    const d = await load()
    await d.createType('b1', type)
    const [t] = await d.listTypes('b1')
    const made = await d.createRequest('b1', t.id, input, T0)
    if (made.status !== 'ok') throw new Error('gagal')
    const pub = await d.getStatusByToken(made.token)
    expect(pub).toEqual({
      typeName: 'Baptis',
      status: 'diajukan',
      scheduledOn: null,
      createdAt: T0.toISOString(),
    })
    expect(JSON.stringify(pub)).not.toContain('Budi')
    expect(await d.getStatusByToken('salah')).toBeNull()
    const [row] = await d.listRequests('b1')
    expect(row).not.toHaveProperty('tokenHash')
    expect(row.checklist).toEqual(['KK', 'Surat'])
    expect(await d.setRequestStatus('b1', row.id, 'dijadwalkan', null)).toBe('bad_transition')
    expect(await d.setRequestStatus('b2', row.id, 'diverifikasi', null)).toBe('not_found')
    expect(await d.setRequestStatus('b1', row.id, 'diverifikasi', null, T0)).toBe('ok')
    expect(await d.setRequestStatus('b1', row.id, 'dijadwalkan', null)).toBe('need_date')
    expect(await d.setRequestStatus('b1', row.id, 'dijadwalkan', '2027-01-10', T0)).toBe('ok')
    expect((await d.getStatusByToken(made.token))?.scheduledOn).toBe('2027-01-10')
    expect(await d.saveRequestNotes('b1', row.id, 'sudah telepon', [1, 1, 0, 9, -1])).toBe(true)
    expect(await d.saveRequestNotes('b2', row.id, 'x', [])).toBe(false)
    expect(await d.setRequestStatus('b1', row.id, 'selesai', null, T0)).toBe('ok')
    const done = await d.getRequest('b1', row.id)
    expect(done).toMatchObject({ status: 'selesai', note: 'sudah telepon', checked: [0, 1] })
    expect(await d.getRequest('b2', row.id)).toBeNull()
    expect(await d.deleteType('b1', t.id)).toBe('in_use')
    expect(await d.purgeExpiredRequests(new Date(T0.getTime() + 89 * 86_400_000))).toBe(0)
    expect(await d.purgeExpiredRequests(new Date(T0.getTime() + 91 * 86_400_000))).toBe(1)
  })
  it('jenis nonaktif/asing ditolak; throttle; antrean: berjalan dulu terlama, lalu tertutup', async () => {
    const d = await load()
    await d.createType('b1', type)
    const [t] = await d.listTypes('b1')
    expect((await d.createRequest('b1', 'tak-ada', input, T0)).status).toBe('not_found')
    await d.setTypeActive('b1', t.id, false)
    expect((await d.createRequest('b1', t.id, input, T0)).status).toBe('not_found')
    await d.setTypeActive('b1', t.id, true)
    for (let i = 0; i < 10; i++)
      expect(
        (await d.createRequest('b1', t.id, { ...input, applicantName: `P${i}` }, T0)).status,
      ).toBe('ok')
    expect((await d.createRequest('b1', t.id, input, T0)).status).toBe('throttled')
    const later = new Date(T0.getTime() + 61_000)
    await d.createRequest('b1', t.id, { ...input, applicantName: 'Baru' }, later)
    const first = (await d.listRequests('b1'))[0]
    await d.setRequestStatus('b1', first.id, 'ditolak', null)
    const names = (await d.listRequests('b1')).map((r) => r.applicantName)
    expect(names.at(-1)).toBe('P0')
    expect(names[0]).toBe('P1')
    expect(await d.purgeExpiredRequests(new Date(T0.getTime() + 13 * 31 * 86_400_000))).toBe(11)
  })
})

describe('selesai → data jemaat, tautan, lead time (mock)', () => {
  async function setup(kind: 'baptis' | 'sidi' | 'nikah' | 'lainnya') {
    const d = await load()
    const members = await import('./members')
    const andi = (await members.searchMembers('b1', 'Siti'))[0].id
    await d.createType('b1', { ...type, kind })
    const [t] = await d.listTypes('b1')
    const made = await d.createRequest('b1', t.id, input, T0)
    if (made.status !== 'ok') throw new Error('gagal')
    const [row] = await d.listRequests('b1')
    expect(row).toMatchObject({ kind, leadDays: 7, memberId: null })
    return { d, members, andi, row }
  }
  const finish = async (d: Awaited<ReturnType<typeof load>>, id: string, date: string | null) => {
    await d.setRequestStatus('b1', id, 'diverifikasi', null, T0)
    await d.setRequestStatus('b1', id, 'dijadwalkan', date ?? '2027-01-10', T0)
    if (!date) return d.setRequestStatus('b1', id, 'selesai', null, T0)
    return d.setRequestStatus('b1', id, 'selesai', null, T0)
  }
  it('baptis: tanggal jadwal masuk ke data jemaat; tidak menimpa yang sudah ada', async () => {
    const { d, members, andi, row } = await setup('baptis')
    expect(await d.linkRequestMember('b1', row.id, andi)).toBe(true)
    expect(await d.linkRequestMember('b2', row.id, andi)).toBe(false)
    expect(await d.applyCompletion('b1', row.id)).toBe('none')
    await finish(d, row.id, null)
    expect(await d.applyCompletion('b1', row.id, T0)).toBe('filled')
    expect((await members.getMember('b1', andi))?.baptizedOn).toBe('2027-01-10')
    expect(await d.applyCompletion('b1', row.id, T0)).toBe('already')
    expect((await members.getMember('b1', andi))?.baptizedOn).toBe('2027-01-10')
  })
  it('tanpa tautan atau jenis lainnya: tidak mengubah apa pun; lepas tautan', async () => {
    const a = await setup('nikah')
    await finish(a.d, a.row.id, null)
    expect(await a.d.applyCompletion('b1', a.row.id)).toBe('none')
    const b = await setup('lainnya')
    await b.d.linkRequestMember('b1', b.row.id, b.andi)
    await finish(b.d, b.row.id, null)
    expect(await b.d.applyCompletion('b1', b.row.id)).toBe('none')
    await b.d.linkRequestMember('b1', b.row.id, null)
    expect((await b.d.getRequest('b1', b.row.id))?.memberId).toBeNull()
    expect(await b.d.applyCompletion('b1', 'tak-ada')).toBe('none')
  })
  it('sidi/nikah mengisi kolomnya; jemaat tak ditemukan → none; hitung pengajuan baru', async () => {
    const s = await setup('sidi')
    expect(await s.d.countNewRequests('b1')).toBe(1)
    await s.d.linkRequestMember('b1', s.row.id, s.andi)
    await finish(s.d, s.row.id, null)
    expect(await s.d.applyCompletion('b1', s.row.id)).toBe('filled')
    expect((await s.members.getMember('b1', s.andi))?.sidiOn).toBe('2027-01-10')
    expect(await s.d.countNewRequests('b1')).toBe(0)
    const n = await setup('nikah')
    await n.d.linkRequestMember('b1', n.row.id, '99999999-9999-4999-8999-999999999999')
    await finish(n.d, n.row.id, null)
    expect(await n.d.applyCompletion('b1', n.row.id)).toBe('none')
  })
})
