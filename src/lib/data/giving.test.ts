import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeQris } from '../../../tests/helpers/qris'
import { parseQris } from '@/lib/giving/qris'

async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries({
    BETTER_AUTH_SECRET: 'x'.repeat(32),
    NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
    USE_MOCK_DATA: 'true',
  }))
    vi.stubEnv(k, v)
  const d = await import('./giving')
  d.resetMockGiving()
  return d
}
afterEach(() => vi.unstubAllEnvs())
const bca = { bank: 'BCA', number: '1234567890', holder: 'Gereja', note: '' }
const totals = { masuk: 1, keluar: 1, masukByCategory: [], keluarByCategory: [] }

describe('rekening maker-checker (mock)', () => {
  it('usulan belum berlaku; pengaju tak bisa menyetujui; admin lain menerapkan', async () => {
    const d = await load()
    expect(
      await d.createProposal('b1', { action: 'add', channelId: null, input: bca }, 'tres'),
    ).toBe('ok')
    expect(await d.listChannels('b1')).toEqual([])
    expect(await d.countPending('b1')).toBe(1)
    const [p] = await d.listPending('b1')
    expect(await d.decideProposal('b1', p.id, 'setuju', 'tres')).toBe('self')
    expect(await d.decideProposal('b2', p.id, 'setuju', 'adm')).toBe('not_found')
    expect(await d.decideProposal('b1', p.id, 'setuju', 'adm')).toBe('ok')
    expect(await d.decideProposal('b1', p.id, 'setuju', 'adm')).toBe('not_found')
    const [c] = await d.listChannels('b1')
    expect(c).toMatchObject(bca)
    expect(await d.lastChannelChange('b1')).toBe(c.updatedAt)
    expect(await d.lastChannelChange('b2')).toBeNull()
  })
  it('ganti dan hapus menampilkan rekening sekarang; tolak tidak mengubah', async () => {
    const d = await load()
    await d.createProposal('b1', { action: 'add', channelId: null, input: bca }, 'tres')
    await d.decideProposal('b1', (await d.listPending('b1'))[0].id, 'setuju', 'adm')
    const [c] = await d.listChannels('b1')
    expect(
      await d.createProposal('b1', { action: 'replace', channelId: 'tak-ada', input: bca }, 'tres'),
    ).toBe('not_found')
    await d.createProposal(
      'b1',
      { action: 'replace', channelId: c.id, input: { ...bca, number: '99999' } },
      'tres',
    )
    const [rep] = await d.listPending('b1')
    expect(rep.current).toMatchObject({ number: '1234567890' })
    await d.decideProposal('b1', rep.id, 'tolak', 'adm')
    expect((await d.listChannels('b1'))[0].number).toBe('1234567890')
    await d.createProposal(
      'b1',
      { action: 'replace', channelId: c.id, input: { ...bca, number: '99999' } },
      'tres',
    )
    await d.decideProposal('b1', (await d.listPending('b1'))[0].id, 'setuju', 'adm')
    expect((await d.listChannels('b1'))[0].number).toBe('99999')
    await d.createProposal('b1', { action: 'remove', channelId: c.id, input: null }, 'tres')
    await d.decideProposal('b1', (await d.listPending('b1'))[0].id, 'setuju', 'adm')
    expect(await d.listChannels('b1')).toEqual([])
  })
})

describe('tampilan & ringkasan (mock)', () => {
  it('visibilitas bawaan publik, per cabang', async () => {
    const d = await load()
    expect(await d.getVisibility('b1')).toBe('publik')
    await d.setVisibility('b1', 'sembunyi')
    expect(await d.getVisibility('b1')).toBe('sembunyi')
    expect(await d.getVisibility('b2')).toBe('publik')
  })
  it('terbit mengganti bulan yang sama, urut terbaru, tarik kembali', async () => {
    const d = await load()
    await d.publishSummary('b1', '2027-01', totals, ['a'], 'u')
    await d.publishSummary('b1', '2027-02', totals, [], 'u')
    await d.publishSummary('b1', '2027-01', { ...totals, masuk: 9 }, ['b'], 'u')
    const l = await d.listSummaries('b1')
    expect(l.map((s) => s.period)).toEqual(['2027-02', '2027-01'])
    expect(l[1]).toMatchObject({ stories: ['b'], totals: { masuk: 9 } })
    expect(await d.listSummaries('b1', 1)).toHaveLength(1)
    expect(await d.listSummaries('b2')).toEqual([])
    const photo = { mediaId: 'm1', width: 8, height: 6, alt: 'F' }
    await d.publishSummary('b1', '2027-03', totals, [], 'u', photo)
    expect((await d.listSummaries('b1'))[0]).toMatchObject({ period: '2027-03', photo })
    expect(l[1].photo).toBeNull()
    expect(await d.unpublishSummary('b1', '2027-02')).toBe(true)
    expect(await d.unpublishSummary('b1', '2027-02')).toBe(false)
  })
})

describe('QRIS maker-checker (mock)', () => {
  const q = () => {
    const r = parseQris(fakeQris())
    if (!r.ok) throw new Error('fixture')
    return r.qris
  }
  it('usulan belum berlaku; pengaju tak bisa menyetujui; ganti; hapus; hitungan menunggu', async () => {
    const d = await load()
    expect(await d.proposeQris('b1', null, 'tres')).toBe('no_qris')
    expect(await d.proposeQris('b1', q(), 'tres')).toBe('ok')
    expect(await d.getQris('b1')).toBeNull()
    expect(await d.countPending('b1')).toBe(1)
    const [p] = await d.listPendingQris('b1')
    expect(await d.decideQris('b1', p.id, 'setuju', 'tres')).toBe('self')
    expect(await d.decideQris('b1', 'x', 'setuju', 'adm')).toBe('not_found')
    expect(await d.decideQris('b1', p.id, 'setuju', 'adm')).toBe('ok')
    expect(await d.getQris('b1')).toMatchObject({ merchant: 'GKI CONTOH' })
    expect(await d.getQris('b2')).toBeNull()
    expect(await d.countPending('b1')).toBe(0)
    await d.proposeQris('b1', null, 'tres')
    await d.decideQris('b1', (await d.listPendingQris('b1'))[0].id, 'tolak', 'adm')
    expect(await d.getQris('b1')).not.toBeNull()
    await d.proposeQris('b1', null, 'tres')
    await d.decideQris('b1', (await d.listPendingQris('b1'))[0].id, 'setuju', 'adm')
    expect(await d.getQris('b1')).toBeNull()
  })
})
