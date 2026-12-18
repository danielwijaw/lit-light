import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const getGrants = vi.fn()
const authorize = vi.fn()
const recordAudit = vi.fn()
const saveWeekDraft = vi.fn()
const publishWeek = vi.fn()
const updateTag = vi.fn()
const getWeekRecord = vi.fn()
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/audit', () => ({ recordAudit: (e: unknown) => recordAudit(e) }))
vi.mock('@/lib/data/church', () => ({
  getChurchProfile: async () => ({
    name: 'G',
    tagline: '',
    serviceTimes: [{ dayOfWeek: 0, startTime: '09:30', label: 'Raya' }],
  }),
}))
vi.mock('@/lib/data/weeks', () => ({
  getPrimaryBranchId: async () => 'b1',
  getWeekRecord: (...a: unknown[]) => getWeekRecord(...a),
  saveWeekDraft: (...a: unknown[]) => saveWeekDraft(...a),
  publishWeek: (...a: unknown[]) => publishWeek(...a),
}))
vi.mock('@/lib/auth/authorize', async (orig) => ({
  ...(await orig<typeof import('@/lib/auth/authorize')>()),
  authorize: (...a: unknown[]) => authorize(...a),
}))
const uploadImage = vi.fn()
vi.mock('@/lib/media/upload', async (orig) => ({
  ...(await orig<typeof import('@/lib/media/upload')>()),
  uploadImage: (...a: unknown[]) => uploadImage(...a),
}))
vi.mock('next/cache', () => ({ updateTag: (t: string) => updateTag(t) }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import { ForbiddenError } from '@/lib/auth/authorize'
import { saveWeekAction, wizardAction } from './actions'

const MON = '2026-12-14'
function form(extra: Record<string, string> = {}) {
  const f = new FormData()
  const base = { startsOn: MON, s0_label: 'Raya', s0_time: '09:30', s0_theme: 'Tema', ...extra }
  for (const [k, v] of Object.entries(base)) f.set(k, v)
  return f
}

beforeEach(() => {
  for (const m of [
    getSession,
    getGrants,
    authorize,
    recordAudit,
    saveWeekDraft,
    publishWeek,
    updateTag,
    uploadImage,
  ])
    m.mockReset()
  getSession.mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
  authorize.mockResolvedValue({})
})

describe('saveWeekAction', () => {
  it('tanpa sesi → ke halaman masuk', async () => {
    getSession.mockResolvedValue(null)
    await expect(saveWeekAction(form())).rejects.toThrow('REDIRECT:/admin/masuk')
    expect(saveWeekDraft).not.toHaveBeenCalled()
  })

  it('tanpa cabang atau tanggal bukan Senin → galat, tidak menyimpan', async () => {
    getGrants.mockResolvedValue([])
    await expect(saveWeekAction(form())).rejects.toThrow('galat=cabang')
    getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    await expect(saveWeekAction(form({ startsOn: '2026-12-15' }))).rejects.toThrow('galat=cabang')
    expect(saveWeekDraft).not.toHaveBeenCalled()
  })

  it('simpan draf memerlukan announcement.write; tidak memicu publish/cache', async () => {
    await expect(saveWeekAction(form())).rejects.toThrow(`ok=draf`)
    expect(authorize).toHaveBeenCalledWith('announcement.write', 'b1')
    expect(saveWeekDraft).toHaveBeenCalledWith(
      'b1',
      MON,
      expect.objectContaining({ services: expect.any(Array) }),
    )
    expect(publishWeek).not.toHaveBeenCalled()
    expect(updateTag).not.toHaveBeenCalled()
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'week.draft_saved',
        targetId: MON,
        branchId: 'b1',
        actorUserId: 'u1',
      }),
    )
  })

  it('terbitkan memerlukan week.publish, membuang cache, dan tercatat', async () => {
    await expect(saveWeekAction(form({ intent: 'publish' }))).rejects.toThrow('ok=terbit')
    expect(authorize).toHaveBeenCalledWith('week.publish', 'b1')
    expect(publishWeek).toHaveBeenCalledWith('b1', MON)
    expect(updateTag).toHaveBeenCalledWith('home')
    expect(updateTag).toHaveBeenCalledWith('week:b1')
    expect(recordAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'week.published' }))
  })

  it('tanpa izin → galat izin, tidak ada yang disimpan', async () => {
    authorize.mockRejectedValue(new ForbiddenError('week.publish'))
    await expect(saveWeekAction(form({ intent: 'publish' }))).rejects.toThrow('galat=izin')
    expect(saveWeekDraft).not.toHaveBeenCalled()
  })

  it('galat tak terduga dari authorize diteruskan', async () => {
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(saveWeekAction(form())).rejects.toThrow('DB mati')
  })

  it('isian tidak valid → galat isian, tidak menyimpan', async () => {
    await expect(saveWeekAction(form({ s0_time: 'salah' }))).rejects.toThrow('galat=isian')
    expect(saveWeekDraft).not.toHaveBeenCalled()
  })

  it('formulir panjang tidak menghapus halaman manual dari wizard', async () => {
    const pages = [{ title: 'Sapaan', body: 'Shalom', image: null }]
    getWeekRecord.mockResolvedValueOnce({ draft: { manualPages: pages } })
    await expect(saveWeekAction(form())).rejects.toThrow('ok=draf')
    expect(saveWeekDraft.mock.calls.at(-1)![2].manualPages).toEqual(pages)
  })
})

describe('wizardAction', () => {
  const step = (n: number, extra: Record<string, string> = {}) =>
    form({
      startsOn: MON,
      step: String(n),
      intent: 'next',
      s0_label: 'Raya',
      s0_time: '09:30',
      s0_theme: 'Tema',
      ...extra,
    })
  beforeEach(() => {
    getWeekRecord.mockResolvedValue(null)
    publishWeek.mockResolvedValue(true)
  })

  it('simpan langkah 1 lalu maju ke langkah 2 (audit, tanpa buang cache)', async () => {
    await expect(wizardAction(step(1))).rejects.toThrow(
      `REDIRECT:/admin/minggu?minggu=${MON}&langkah=2`,
    )
    expect(authorize).toHaveBeenCalledWith('announcement.write', 'b1')
    expect(saveWeekDraft).toHaveBeenCalledWith(
      'b1',
      MON,
      expect.objectContaining({ services: [expect.objectContaining({ label: 'Raya' })] }),
    )
    expect(recordAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'week.draft_saved', targetId: MON }),
    )
    expect(updateTag).not.toHaveBeenCalled()
  })
  it('kembali mundur satu langkah tetapi tidak di bawah 1; keluar ke dasbor', async () => {
    await expect(wizardAction(step(3, { intent: 'prev' }))).rejects.toThrow('langkah=2')
    await expect(wizardAction(step(1, { intent: 'prev' }))).rejects.toThrow('langkah=1')
    await expect(wizardAction(step(2, { intent: 'exit' }))).rejects.toThrow('REDIRECT:/admin')
    expect(saveWeekDraft).toHaveBeenCalledTimes(2) // langkah petugas tidak menyimpan
  })
  it('intent asing dianggap lanjut, bukan terbit', async () => {
    await expect(wizardAction(step(1, { intent: 'publish-semua' }))).rejects.toThrow('langkah=2')
    expect(publishWeek).not.toHaveBeenCalled()
  })
  it('langkah 4 lanjut ke renungan (5), lalu pokok doa (6); langkah pengantar tidak menyimpan isian', async () => {
    await expect(wizardAction(step(4, { a0_kind: 'umum', a0_text: 'Hai' }))).rejects.toThrow(
      'langkah=5',
    )
    await expect(wizardAction(step(5, { intent: 'next' }))).rejects.toThrow('langkah=6')
    saveWeekDraft.mockClear()
    await expect(wizardAction(step(6, { intent: 'next' }))).rejects.toThrow('langkah=6')
    expect(saveWeekDraft).not.toHaveBeenCalled()
  })
  it('isian salah → tetap di langkah itu dengan galat, draf tidak berubah', async () => {
    await expect(wizardAction(step(1, { s0_time: 'salah' }))).rejects.toThrow(
      'langkah=1&galat=isian',
    )
    expect(saveWeekDraft).not.toHaveBeenCalled()
  })
  it('memakai draf yang ada dan minggu lalu sebagai dasar', async () => {
    getWeekRecord.mockImplementation(async (_b: string, start: string) =>
      start === MON
        ? null
        : {
            startsOn: start,
            draft: {
              liturgicalName: '',
              announcements: [],
              services: [
                {
                  label: 'Lama',
                  time: '07:00',
                  theme: '',
                  scriptureRef: '',
                  preacher: 'Pdt. Lama',
                  livestreamUrl: '',
                  songs: [],
                },
              ],
            },
            published: null,
            publishedAt: null,
          },
    )
    await expect(
      wizardAction(step(1, { s0_label: 'Lama', s0_time: '07:00', s0_theme: 'Baru' })),
    ).rejects.toThrow('langkah=2')
    expect(saveWeekDraft).toHaveBeenCalledWith(
      'b1',
      MON,
      expect.objectContaining({
        services: [expect.objectContaining({ label: 'Lama', theme: 'Baru' })],
      }),
    )
  })
  it('terbit dari pratinjau: week.publish, buang cache, audit, tampil "terbit"', async () => {
    await expect(wizardAction(step(6, { intent: 'publish' }))).rejects.toThrow(
      'langkah=6&ok=terbit',
    )
    expect(authorize).toHaveBeenCalledWith('week.publish', 'b1')
    expect(publishWeek).toHaveBeenCalledWith('b1', MON)
    expect(updateTag).toHaveBeenCalledWith('home')
    expect(updateTag).toHaveBeenCalledWith('week:b1')
    expect(recordAudit).toHaveBeenCalledWith(expect.objectContaining({ action: 'week.published' }))
  })
  it('terbit tanpa draf tersimpan → galat belum', async () => {
    publishWeek.mockResolvedValue(false)
    await expect(wizardAction(step(6, { intent: 'publish' }))).rejects.toThrow('galat=belum')
    expect(updateTag).not.toHaveBeenCalled()
  })
  it('galat: tanpa sesi, tanpa cabang/tanggal salah, tanpa izin, galat tak terduga', async () => {
    getSession.mockResolvedValue(null)
    await expect(wizardAction(step(1))).rejects.toThrow('REDIRECT:/admin/masuk')
    getSession.mockResolvedValue({ user: { id: 'u1' } })
    await expect(wizardAction(step(1, { startsOn: '2026-12-15' }))).rejects.toThrow('galat=cabang')
    getGrants.mockResolvedValue([])
    await expect(wizardAction(step(1))).rejects.toThrow('galat=cabang')
    getGrants.mockResolvedValue([{ role: 'church_admin', branchId: null }])
    authorize.mockRejectedValue(new ForbiddenError('week.publish'))
    await expect(wizardAction(step(6, { intent: 'publish' }))).rejects.toThrow(
      'langkah=6&galat=izin',
    )
    authorize.mockRejectedValue(new Error('DB mati'))
    await expect(wizardAction(step(1))).rejects.toThrow('DB mati')
    expect(saveWeekDraft).not.toHaveBeenCalled()
  })

  describe('langkah 5: foto halaman manual', () => {
    const IMG = '11111111-1111-4111-8111-111111111111'
    const withFile = (extra: Record<string, string> = {}) => {
      const f = step(5, { m0_title: 'Sapaan', m0_body: 'Shalom', m0_alt: 'Jemaat', ...extra })
      f.set('m0_file', new File(['x'], 'foto.png'))
      f.set('m1_file', new File([], '')) // tidak memilih berkas
      return f
    }
    it('berkas diproses, id masuk ke draf, urutan authn→authz→simpan→audit', async () => {
      uploadImage.mockResolvedValueOnce({ ok: true, id: IMG, width: 800, height: 600 })
      await expect(wizardAction(withFile({ m0_nofoto: 'on' }))).rejects.toThrow('langkah=6')
      expect(uploadImage).toHaveBeenCalledTimes(1)
      expect(uploadImage).toHaveBeenCalledWith(expect.any(File), 'photo', 'u1')
      expect(saveWeekDraft.mock.calls.at(-1)![2].manualPages).toEqual([
        {
          title: 'Sapaan',
          body: 'Shalom',
          image: { mediaId: IMG, width: 800, height: 600, alt: 'Jemaat' },
        },
      ])
      expect(recordAudit).toHaveBeenCalledWith(
        expect.objectContaining({ action: 'week.draft_saved' }),
      )
    })
    it('foto ditolak → isian lain tetap tersimpan, kembali ke langkah 5 dengan galat', async () => {
      uploadImage.mockResolvedValueOnce({ ok: false, error: 'ukuran' })
      await expect(wizardAction(withFile())).rejects.toThrow('langkah=5&galat=foto-ukuran')
      expect(saveWeekDraft.mock.calls.at(-1)![2].manualPages).toEqual([
        { title: 'Sapaan', body: 'Shalom', image: null },
      ])
    })
    it('tanpa berkas dipilih → tidak mengunggah', async () => {
      await expect(wizardAction(step(5, { m0_title: 'T', m0_body: 'x' }))).rejects.toThrow(
        'langkah=6',
      )
      expect(uploadImage).not.toHaveBeenCalled()
    })
  })
})
