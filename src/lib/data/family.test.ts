import { afterEach, describe, expect, it, vi } from 'vitest'
import { relationFromForm, type RelationInput } from '@/lib/members/family'

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
  const members = await import('./members')
  const family = await import('./family')
  const id = async (q: string) => (await members.searchMembers('b1', q))[0].id
  return { members, family, id }
}
afterEach(() => vi.unstubAllEnvs())

const rel = (o: Record<string, string>): RelationInput => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  const r = relationFromForm(f)
  if (!r.success) throw new Error('masukan tes tidak sah')
  return r.data
}
const consent = (purpose: 'warta' | 'foto', grantedBy: string | null = null) => ({
  purpose,
  method: 'lisan' as const,
  grantedBy,
})

describe('family (mode mock)', () => {
  it('data contoh: pasangan, orang tua, anak, dan saudara terturunkan', async () => {
    const { family, id } = await load()
    const andi = await family.getFamily('b1', await id('Andi'))
    expect(andi.spouses.map((s) => [s.fullName, s.subtype, s.marriedOn])).toEqual([
      ['Siti Contoh', 'menikah', '2005-06-11'],
    ])
    expect(andi.children.map((c) => c.fullName)).toEqual(['Dewi Contoh'])
    const dewi = await family.getFamily('b1', await id('Dewi'))
    expect(dewi.parents.map((p) => p.fullName).sort()).toEqual(['Andi Contoh', 'Siti Contoh'])
  })
  it('menambah anak/orang tua/pasangan, menolak ganda, lingkaran, dan orang di luar cabang', async () => {
    const { family, id, members } = await load()
    const cahya = await id('Cahya')
    const bapak = await id('Bapak')
    expect(
      await family.addRelation(
        'b1',
        cahya,
        rel({ kind: 'parent', other: bapak, subtype: 'angkat' }),
      ),
    ).toBe('ok')
    expect(
      await family.addRelation(
        'b1',
        cahya,
        rel({ kind: 'parent', other: bapak, subtype: 'angkat' }),
      ),
    ).toBe('duplicate')
    expect(
      await family.addRelation(
        'b1',
        bapak,
        rel({ kind: 'parent', other: cahya, subtype: 'kandung' }),
      ),
    ).toBe('cycle')
    expect(
      await family.addRelation(
        'b1',
        cahya,
        rel({ kind: 'child', other: cahya, subtype: 'kandung' }),
      ),
    ).toBe('cycle')
    expect(
      await family.addRelation(
        'b1',
        cahya,
        rel({ kind: 'spouse', other: bapak, subtype: 'janda_duda' }),
      ),
    ).toBe('ok')
    expect(
      await family.addRelation(
        'b1',
        cahya,
        rel({ kind: 'spouse', other: bapak, subtype: 'menikah' }),
      ),
    ).toBe('duplicate')
    expect(
      await family.addRelation(
        'b1',
        cahya,
        rel({ kind: 'child', other: '11111111-1111-4111-8111-111111111111', subtype: 'kandung' }),
      ),
    ).toBe('not_found')
    await members.listMembers('b2')
    expect(
      await family.addRelation(
        'b2',
        cahya,
        rel({ kind: 'parent', other: bapak, subtype: 'kandung' }),
      ),
    ).toBe('not_found')
    const view = await family.getFamily('b1', cahya)
    expect(view.parents[0]).toMatchObject({ fullName: 'Bapak Fiktif', subtype: 'angkat' })
    // orang di luar cabang tidak ditampilkan
    expect((await family.getFamily('b2', cahya)).parents).toEqual([])
  })
  it('melepas hubungan: hanya miliknya sendiri', async () => {
    const { family, id } = await load()
    const andi = await id('Andi')
    const v = await family.getFamily('b1', andi)
    expect(await family.removeRelation('b1', await id('Cahya'), v.children[0].edgeId)).toBe(false)
    expect(await family.removeRelation('b1', andi, v.children[0].edgeId)).toBe(true)
    expect((await family.getFamily('b1', andi)).children).toEqual([])
    expect(await family.removeRelation('b1', andi, v.children[0].edgeId)).toBe(false)
    expect(await family.removeRelation('b2', andi, v.spouses[0].edgeId)).toBe(false)
  })
  it('pilihan tautan memuat jemaat cabang tanpa orang itu sendiri', async () => {
    const { family, id } = await load()
    const andi = await id('Andi')
    const opts = await family.listLinkOptions('b1', andi)
    expect(opts).toHaveLength(4)
    expect(opts.some((o) => o.personId === andi)).toBe(false)
  })
  it('persetujuan dewasa: sendiri; ganda ditolak; ditarik lalu boleh lagi; riwayat tetap', async () => {
    const { family, id } = await load()
    const andi = await id('Andi')
    const NOW = new Date('2026-12-17T00:00:00Z')
    expect(await family.grantConsent('b1', andi, consent('warta'), 'u1', NOW)).toBe('ok')
    expect(await family.grantConsent('b1', andi, consent('warta'), 'u1', NOW)).toBe('already')
    expect(
      await family.grantConsent('b1', andi, consent('foto', await id('Siti')), 'u1', NOW),
    ).toBe('dewasa_sendiri')
    const [c] = await family.listConsents('b1', andi)
    expect(c).toMatchObject({
      purpose: 'warta',
      method: 'lisan',
      withdrawnAt: null,
      grantedByName: null,
    })
    expect(await family.withdrawConsent('b1', andi, c.id, NOW)).toBe(true)
    expect(await family.withdrawConsent('b1', andi, c.id, NOW)).toBe(false)
    expect(await family.grantConsent('b1', andi, consent('warta'), 'u1', NOW)).toBe('ok')
    expect(await family.listConsents('b1', andi)).toHaveLength(2)
    expect(await family.listConsents('b2', andi)).toEqual([])
    expect(await family.grantConsent('b2', andi, consent('warta'), 'u1')).toBe('not_found')
    expect(await family.withdrawConsent('b2', andi, c.id)).toBe(false)
  })
  it('persetujuan anak: wajib orang tua/wali tertaut', async () => {
    const { family, id } = await load()
    const dewi = await id('Dewi')
    const andi = await id('Andi')
    expect(await family.grantConsent('b1', dewi, consent('foto'), 'u1')).toBe('wali_wajib')
    expect(await family.grantConsent('b1', dewi, consent('foto', await id('Cahya')), 'u1')).toBe(
      'bukan_wali',
    )
    expect(await family.grantConsent('b1', dewi, consent('foto', andi), 'u1')).toBe('ok')
    expect((await family.listConsents('b1', dewi))[0].grantedByName).toBe('Andi Contoh')
  })
  it('consentedMemberIds: tujuan sama, belum ditarik, hanya yang diminta', async () => {
    const { family, id } = await load()
    const [andi, siti] = [await id('Andi'), await id('Siti')]
    expect((await family.consentedMemberIds([], 'warta')).size).toBe(0)
    await family.grantConsent('b1', andi, consent('warta'), 'u1')
    await family.grantConsent('b1', siti, consent('foto'), 'u1')
    expect([...(await family.consentedMemberIds([andi, siti], 'warta'))]).toEqual([andi])
    expect((await family.consentedMemberIds([siti], 'warta')).size).toBe(0)
    const [c] = await family.listConsents('b1', andi)
    await family.withdrawConsent('b1', andi, c.id)
    expect((await family.consentedMemberIds([andi], 'warta')).size).toBe(0)
  })
})
