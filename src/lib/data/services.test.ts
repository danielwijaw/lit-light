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
