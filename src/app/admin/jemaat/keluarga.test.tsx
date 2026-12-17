import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const fam = {
  addRelation: vi.fn(),
  removeRelation: vi.fn(),
  grantConsent: vi.fn(),
  withdrawConsent: vi.fn(),
}
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/weeks', () => ({ getPrimaryBranchId: async () => 'b1' }))
vi.mock('@/lib/data/family', () => ({
  addRelation: (...a: unknown[]) => fam.addRelation(...a),
  removeRelation: (...a: unknown[]) => fam.removeRelation(...a),
  grantConsent: (...a: unknown[]) => fam.grantConsent(...a),
  withdrawConsent: (...a: unknown[]) => fam.withdrawConsent(...a),
}))
vi.mock('@/lib/auth/authorize', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth/authorize')>()),
  authorize: (...a: unknown[]) => authorize(...a),
}))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { ForbiddenError } from '@/lib/auth/authorize'
import {
  addRelationAction,
  grantConsentAction,
  removeRelationAction,
  withdrawConsentAction,
} from './family-actions'
import { ConsentSection, FamilySection } from './FamilySections'

const ME = '11111111-1111-4111-8111-111111111111'
const OTHER = '22222222-2222-4222-8222-222222222222'
const EDGE = '33333333-3333-4333-8333-333333333333'
const form = (o: Record<string, string>) => {
  const f = new FormData()
  for (const [k, v] of Object.entries(o)) f.set(k, v)
  return f
}
const empty = {
  parents: [],
  children: [],
  spouses: [],
  siblings: [],
  grandparents: [],
  grandchildren: [],
}

beforeEach(() => {
  for (const m of [getSession, getGrants, authorize, recordAudit, ...Object.values(fam)])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
  authorize.mockResolvedValue({})
})

describe('addRelationAction', () => {
  const rel = (o: Record<string, string> = {}) =>
    form({ memberId: ME, kind: 'parent', other: OTHER, subtype: 'kandung', ...o })
  it('tautkan: authz member.write, simpan, audit hanya id/jenis', async () => {
    fam.addRelation.mockResolvedValue('ok')
    await expect(addRelationAction(rel())).rejects.toThrow(
      `REDIRECT:/admin/jemaat/${ME}?ok=hubungan#keluarga`,
    )
    expect(authorize).toHaveBeenCalledWith('member.write', 'b1')
    expect(fam.addRelation).toHaveBeenCalledWith(
      'b1',
      ME,
      expect.objectContaining({ kind: 'parent', other: OTHER }),
    )
    expect(recordAudit).toHaveBeenCalledWith({
      actorUserId: 'u1',
      action: 'member.relation_added',
      targetType: 'member',
      targetId: ME,
      branchId: 'b1',
      details: { kind: 'parent', subtype: 'kandung' },
    })
  })
  it('hasil bukan ok dipetakan ke galat; isian salah tidak menyimpan', async () => {
    for (const [r, galat] of [
      ['cycle', 'lingkaran'],
      ['duplicate', 'ganda'],
      ['not_found', 'isian'],
    ] as const) {
      fam.addRelation.mockResolvedValue(r)
      await expect(addRelationAction(rel())).rejects.toThrow(`galat=${galat}`)
    }
    fam.addRelation.mockClear()
    await expect(addRelationAction(rel({ kind: 'sepupu' }))).rejects.toThrow('galat=isian')
    await expect(addRelationAction(form({ memberId: 'x' }))).rejects.toThrow(
      'REDIRECT:/admin/jemaat?galat=isian',
    )
    expect(fam.addRelation).not.toHaveBeenCalled()
    expect(recordAudit).not.toHaveBeenCalled()
  })
  it('tanpa izin ditolak sebelum menyentuh data', async () => {
    authorize.mockRejectedValue(new ForbiddenError('member.write'))
    await expect(addRelationAction(rel())).rejects.toThrow(`/admin/jemaat/${ME}?galat=izin`)
    getSession.mockResolvedValue(null)
    await expect(addRelationAction(rel())).rejects.toThrow('REDIRECT:/admin/masuk')
    expect(fam.addRelation).not.toHaveBeenCalled()
  })
})

describe('removeRelationAction', () => {
  it('melepas lalu audit; id salah atau tidak ketemu → galat', async () => {
    fam.removeRelation.mockResolvedValue(true)
    await expect(removeRelationAction(form({ memberId: ME, edgeId: EDGE }))).rejects.toThrow(
      'ok=dilepas',
    )
    expect(fam.removeRelation).toHaveBeenCalledWith('b1', ME, EDGE)
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'member.relation_removed' }),
    )
    recordAudit.mockClear()
    await expect(removeRelationAction(form({ memberId: ME, edgeId: 'x' }))).rejects.toThrow(
      'galat=isian',
    )
    fam.removeRelation.mockResolvedValue(false)
    await expect(removeRelationAction(form({ memberId: ME, edgeId: EDGE }))).rejects.toThrow(
      'galat=isian',
    )
    expect(recordAudit).not.toHaveBeenCalled()
  })
})

describe('persetujuan (aksi)', () => {
  const g = (o: Record<string, string> = {}) =>
    form({ memberId: ME, purpose: 'foto', method: 'lisan', ...o })
  it('mencatat dengan pencatat = akun pengurus; audit memuat tujuan, bukan nama', async () => {
    fam.grantConsent.mockResolvedValue('ok')
    await expect(grantConsentAction(g({ grantedBy: OTHER }))).rejects.toThrow('ok=setuju')
    expect(fam.grantConsent).toHaveBeenCalledWith(
      'b1',
      ME,
      { purpose: 'foto', method: 'lisan', grantedBy: OTHER },
      'u1',
    )
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'member.consent_granted',
        details: { purpose: 'foto', method: 'lisan' },
      }),
    )
  })
  it('tanpa grantedBy → null; hasil penolakan dipetakan', async () => {
    fam.grantConsent.mockResolvedValue('already')
    await expect(grantConsentAction(g())).rejects.toThrow('galat=sudah')
    expect(fam.grantConsent).toHaveBeenCalledWith(
      'b1',
      ME,
      expect.objectContaining({ grantedBy: null }),
      'u1',
    )
    for (const [r, galat] of [
      ['wali_wajib', 'wali'],
      ['bukan_wali', 'wali'],
      ['dewasa_sendiri', 'isian'],
      ['not_found', 'isian'],
    ] as const) {
      fam.grantConsent.mockResolvedValue(r)
      await expect(grantConsentAction(g())).rejects.toThrow(`galat=${galat}`)
    }
    expect(recordAudit).not.toHaveBeenCalled()
  })
  it('tujuan/cara asing ditolak', async () => {
    await expect(grantConsentAction(g({ purpose: 'jual-data' }))).rejects.toThrow('galat=isian')
    await expect(grantConsentAction(g({ method: 'telepati' }))).rejects.toThrow('galat=isian')
    expect(fam.grantConsent).not.toHaveBeenCalled()
  })
  it('menarik persetujuan', async () => {
    fam.withdrawConsent.mockResolvedValue(true)
    await expect(withdrawConsentAction(form({ memberId: ME, consentId: EDGE }))).rejects.toThrow(
      'ok=ditarik',
    )
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'member.consent_withdrawn' }),
    )
    fam.withdrawConsent.mockResolvedValue(false)
    await expect(withdrawConsentAction(form({ memberId: ME, consentId: EDGE }))).rejects.toThrow(
      'galat=isian',
    )
    await expect(withdrawConsentAction(form({ memberId: ME, consentId: 'x' }))).rejects.toThrow(
      'galat=isian',
    )
  })
})

describe('FamilySection', () => {
  const kin = (n: string, subtype = 'kandung') => ({
    personId: OTHER,
    edgeId: EDGE,
    subtype,
    fullName: n,
  })
  it('kosong: pesan; form tautkan hanya untuk yang boleh menulis', () => {
    const html = renderToStaticMarkup(
      <FamilySection
        memberId={ME}
        family={empty}
        options={[{ personId: OTHER, fullName: 'Siti' }]}
        canWrite
      />,
    )
    expect(html).toContain('Belum ada hubungan keluarga')
    expect(html).toContain('Tautkan keluarga')
    expect(html).toContain('<option value="' + OTHER + '">Siti</option>')
    const ro = renderToStaticMarkup(
      <FamilySection memberId={ME} family={empty} options={[]} canWrite={false} />,
    )
    expect(ro).not.toContain('Tautkan keluarga')
    expect(
      renderToStaticMarkup(<FamilySection memberId={ME} family={empty} options={[]} canWrite />),
    ).toContain('Belum ada jemaat lain')
  })
  it('kartu keluarga memuat semua kelompok, tautan, dan tombol lepas', () => {
    const family = {
      parents: [kin('Ayah', 'tiri')],
      children: [kin('Anak')],
      spouses: [{ ...kin('Istri', 'menikah'), marriedOn: null }],
      siblings: [{ personId: OTHER, fullName: 'Adik' }],
      grandparents: [{ personId: OTHER, fullName: 'Kakek' }],
      grandchildren: [{ personId: OTHER, fullName: 'Cucu' }],
    }
    const html = renderToStaticMarkup(
      <FamilySection memberId={ME} family={family} options={[]} canWrite />,
    )
    for (const t of [
      'Orang tua',
      'Pasangan',
      'Anak',
      'Saudara',
      'Kakek/nenek',
      'Cucu',
      'Ayah',
      '(tiri)',
      'Lepas hubungan dengan Ayah',
    ])
      expect(html).toContain(t)
    expect(html).toContain(`href="/admin/jemaat/${OTHER}"`)
    const ro = renderToStaticMarkup(
      <FamilySection memberId={ME} family={family} options={[]} canWrite={false} />,
    )
    expect(ro).not.toContain('Lepas')
  })
  it('subtipe tak dikenal ditampilkan apa adanya', () => {
    const html = renderToStaticMarkup(
      <FamilySection
        memberId={ME}
        family={{ ...empty, parents: [kin('X', 'aneh')] }}
        options={[]}
        canWrite={false}
      />,
    )
    expect(html).toContain('(aneh)')
  })
})

describe('ConsentSection', () => {
  const c = (o = {}) => ({
    id: EDGE,
    purpose: 'foto' as const,
    method: 'form' as const,
    grantedByName: null,
    grantedAt: '2026-12-01T00:00:00Z',
    withdrawnAt: null,
    ...o,
  })
  it('dewasa: daftar aktif + tarik, form hanya untuk tujuan yang belum aktif', () => {
    const html = renderToStaticMarkup(
      <ConsentSection
        memberId={ME}
        consents={[c(), c({ id: OTHER, purpose: 'warta', withdrawnAt: '2026-12-05T00:00:00Z' })]}
        child={false}
        guardians={[]}
        canWrite
      />,
    )
    expect(html).toContain('Aktif')
    expect(html).toContain('Ditarik')
    expect(html).toContain('>Tarik<')
    expect(html.match(/>Tarik</g)).toHaveLength(1)
    expect(html).toContain('Catat persetujuan')
    expect(html).not.toContain('name="grantedBy"')
    expect(html).not.toContain('<option value="foto">')
    expect(html).toContain('<option value="warta">')
  })
  it('anak: wajib pilih wali; tanpa wali tertaut → petunjuk; nama wali ditampilkan', () => {
    const withGuardian = renderToStaticMarkup(
      <ConsentSection
        memberId={ME}
        consents={[c({ grantedByName: 'Ayah' })]}
        child
        guardians={[{ personId: OTHER, fullName: 'Ayah' }]}
        canWrite
      />,
    )
    expect(withGuardian).toContain('name="grantedBy"')
    expect(withGuardian).toContain('oleh Ayah')
    const none = renderToStaticMarkup(
      <ConsentSection memberId={ME} consents={[]} child guardians={[]} canWrite />,
    )
    expect(none).toContain('tautkan orang tua atau wali')
    expect(none).toContain('Belum ada persetujuan')
    expect(none).not.toContain('<form')
  })
  it('hanya-lihat: tanpa form; semua tujuan aktif: tanpa form', () => {
    const ro = renderToStaticMarkup(
      <ConsentSection
        memberId={ME}
        consents={[c()]}
        child={false}
        guardians={[]}
        canWrite={false}
      />,
    )
    expect(ro).not.toContain('<form')
    const all = (['warta', 'ulang_tahun', 'foto', 'kontak'] as const).map((p, i) =>
      c({ id: `id${i}`, purpose: p }),
    )
    expect(
      renderToStaticMarkup(
        <ConsentSection memberId={ME} consents={all} child={false} guardians={[]} canWrite />,
      ),
    ).not.toContain('Catat persetujuan')
  })
})
