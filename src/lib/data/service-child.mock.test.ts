import { afterEach, describe, expect, it, vi } from 'vitest'

async function load() {
  vi.resetModules()
  vi.stubEnv('USE_MOCK_DATA', 'true')
  vi.stubEnv('BETTER_AUTH_SECRET', 'x'.repeat(32))
  vi.stubEnv('NEXT_PUBLIC_APP_URL', 'http://localhost:3000')
  const [sv, sc, fam, mem] = await Promise.all([
    import('./services'),
    import('./service-child'),
    import('./family'),
    import('./members'),
  ])
  sv.resetMockServices()
  fam.resetMockFamily()
  return { sv, sc, fam, mem }
}
afterEach(() => vi.unstubAllEnvs())

const B = 'b1'
const T0 = new Date('2026-12-17T03:00:00Z')
const anak = {
  name: 'Penyerahan Anak',
  description: 'd',
  leadDays: 0,
  checklist: [],
  questions: ['Nama ayah dan ibu'],
  kind: 'anak' as const,
}
const input = {
  applicantName: 'Andi',
  wa: '6281234567890',
  details: '',
  answers: [{ q: 'Nama ayah dan ibu', a: 'Andi dan Siti' }],
  preferredDate: null,
  child: { name: 'Eka Putra', bornOn: '2024-03-09' },
}

async function setup(
  over: Partial<typeof anak> = {},
  child: typeof input.child | null = input.child,
) {
  const t = await load()
  await t.sv.createType(B, { ...anak, ...over })
  const [type] = await t.sv.listTypes(B)
  await t.sv.createRequest(B, type!.id, { ...input, child }, T0)
  const [req] = await t.sv.listRequests(B)
  const andi = (await t.mem.searchMembers(B, 'Andi'))[0]!
  return { ...t, id: req!.id, andi }
}
const finish = async (t: Awaited<ReturnType<typeof setup>>) => {
  await t.sv.setRequestStatus(B, t.id, 'diverifikasi', null, T0)
  await t.sv.setRequestStatus(B, t.id, 'dijadwalkan', '2027-01-10', T0)
  await t.sv.setRequestStatus(B, t.id, 'selesai', null, T0)
}

describe('anak dari pengajuan Selesai (mode demo)', () => {
  it('data anak tersimpan di pengajuan; pratinjau menunggu Selesai dan orang tua tertaut', async () => {
    const t = await setup()
    expect((await t.sv.getRequest(B, t.id))?.child).toEqual(input.child)
    expect((await t.sc.childPreview(B, t.id)).state).toBe('not_done')
    expect(await t.sc.addChildFromRequest(B, t.id)).toBe('not_ready')
    await finish(t)
    expect((await t.sc.childPreview(B, t.id)).state).toBe('no_parent')
    expect(await t.sc.addChildFromRequest(B, t.id)).toBe('not_ready')
    expect(await t.sv.applyCompletion(B, t.id)).toBe('none') // jenis anak tak mengisi tanggal jemaat
  })

  it('pratinjau lalu buat anak serumah dengan orang tua + parent_of kandung; kedua kali dilewati', async () => {
    const t = await setup()
    await t.sv.linkRequestMember(B, t.id, t.andi.id)
    await finish(t)
    const p = await t.sc.childPreview(B, t.id)
    expect(p).toMatchObject({
      state: 'ready',
      childName: 'Eka Putra',
      bornOn: '2024-03-09',
      parentName: 'Andi Contoh',
      household: true,
    })
    expect(await t.sc.addChildFromRequest(B, t.id)).toBe('ok')

    const kids = (await t.fam.getFamily(B, t.andi.id)).children
    const eka = kids.find((k) => k.fullName === 'Eka Putra')!
    expect(eka.subtype).toBe('kandung')
    const m = await t.mem.getMember(B, eka.personId)
    expect(m).toMatchObject({ birthYear: 2024, birthMonth: 3, birthDay: 9, wa: '', sex: null })
    expect(m?.household?.id).toBeTruthy()
    expect(m?.household?.id).toBe((await t.mem.getMember(B, t.andi.id))?.household?.id)

    expect((await t.sc.childPreview(B, t.id)).state).toBe('exists')
    expect(await t.sc.addChildFromRequest(B, t.id)).toBe('exists')
    expect(
      (await t.fam.getFamily(B, t.andi.id)).children.filter((k) => k.fullName === 'Eka Putra'),
    ).toHaveLength(1)
  })

  it('orang tua tanpa rumah tangga → anak tanpa rumah tangga; nama sama tetapi lahir beda tetap dibuat', async () => {
    const t = await setup()
    const lone = await t.mem.createMember(B, {
      fullName: 'Orang Tua Tunggal',
      nickname: '',
      sex: null,
      birthDay: null,
      birthMonth: null,
      birthYear: null,
      wa: null,
      lifeStatus: 'hidup',
      baptizedOn: null,
      sidiOn: null,
      marriedOn: null,
      branchStatus: 'tetap',
      household: { mode: 'none' },
    })
    if (!lone.ok) throw new Error('gagal')
    await t.sv.linkRequestMember(B, t.id, lone.id)
    await finish(t)
    expect(await t.sc.childPreview(B, t.id)).toMatchObject({ state: 'ready', household: false })
    expect(await t.sc.addChildFromRequest(B, t.id)).toBe('ok')
    const kid = (await t.fam.getFamily(B, lone.id)).children[0]!
    expect((await t.mem.getMember(B, kid.personId))?.household).toBeNull()
    // saudara kembar nama sama tetapi lahir berbeda → bukan duplikat
    await t.sv.createRequest(
      B,
      (await t.sv.listTypes(B))[0]!.id,
      { ...input, child: { name: 'eka putra', bornOn: '2025-01-01' } },
      T0,
    )
    const second = (await t.sv.listRequests(B)).find((r) => r.id !== t.id)!
    await t.sv.linkRequestMember(B, second.id, lone.id)
    await t.sv.setRequestStatus(B, second.id, 'diverifikasi', null, T0)
    await t.sv.setRequestStatus(B, second.id, 'dijadwalkan', '2027-01-10', T0)
    await t.sv.setRequestStatus(B, second.id, 'selesai', null, T0)
    expect(await t.sc.addChildFromRequest(B, second.id)).toBe('ok')
  })

  it('jenis lain atau tanpa data anak tidak berlaku; orang tua diarsipkan tidak dipakai', async () => {
    const lain = await setup({ kind: 'baptis' as never }, null)
    expect((await lain.sc.childPreview(B, lain.id)).state).toBe('not_applicable')
    expect(await lain.sc.addChildFromRequest(B, lain.id)).toBe('not_ready')
    expect((await lain.sc.childPreview(B, '00000000-0000-4000-8000-000000000000')).state).toBe(
      'not_applicable',
    )

    const t = await setup()
    await t.sv.linkRequestMember(B, t.id, t.andi.id)
    await finish(t)
    await t.mem.archiveMember(B, t.andi.id, { on: '2026-12-01', reason: 'pindah' })
    expect((await t.sc.childPreview(B, t.id)).state).toBe('no_parent')
  })
})
