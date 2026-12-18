import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEMO_CHURCH, DEMO_WEEK } from '@/lib/mock/fixtures'
import { weekContentSchema } from '@/lib/weeks/content'

const getSession = vi.fn()
const getGrants = vi.fn()
const getWeekRecord = vi.fn()
const rosterOverview = vi.fn()
vi.mock('@/lib/data/roster', () => ({ rosterOverview: (...a: unknown[]) => rosterOverview(...a) }))
vi.mock('@/lib/auth/session', () => ({ getSession: () => getSession() }))
vi.mock('@/lib/data/grants', () => ({ getGrants: () => getGrants() }))
vi.mock('@/lib/data/church', () => ({ getChurchProfile: async () => DEMO_CHURCH }))
vi.mock('@/lib/data/weeks', () => ({
  getPrimaryBranchId: async () => 'b1',
  getWeekRecord: (...a: unknown[]) => getWeekRecord(...a),
  lastSungSongs: async () => new Map([['terang dunia', '2026-12-07']]),
}))
vi.mock('@/lib/data/pages', () => ({
  listMenu: async () => [{ slug: 'tentang-kami', title: 'Tentang Kami' }],
}))
vi.mock('@/lib/env', () => ({
  getEnv: () => ({ NEXT_PUBLIC_APP_URL: 'https://gereja.example/' }),
}))
vi.mock('./actions', () => ({ saveWeekAction: vi.fn(), wizardAction: vi.fn() }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`)
  },
}))

import SiapkanMinggu from './page'

const content = weekContentSchema.parse(DEMO_WEEK)
const render = async (q: Record<string, string> = {}) =>
  renderToStaticMarkup(
    await SiapkanMinggu({ searchParams: Promise.resolve({ mode: 'lengkap', ...q }) }),
  )
const wizard = async (q: Record<string, string> = {}) =>
  renderToStaticMarkup(await SiapkanMinggu({ searchParams: Promise.resolve(q) }))

beforeEach(() => {
  getSession.mockReset().mockResolvedValue({ user: { id: 'u1' } })
  getGrants.mockReset().mockResolvedValue([{ role: 'church_admin', branchId: null }])
  getWeekRecord.mockReset().mockResolvedValue(null)
  rosterOverview.mockReset().mockResolvedValue([])
})

describe('/admin/minggu', () => {
  it('tanpa sesi → halaman masuk', async () => {
    getSession.mockResolvedValue(null)
    await expect(render()).rejects.toThrow('REDIRECT:/admin/masuk')
  })

  it('tanpa izin → pesan, tanpa formulir', async () => {
    getGrants.mockResolvedValue([{ role: 'treasurer', branchId: 'b1' }])
    const html = await render()
    expect(html).toContain('belum diizinkan')
    expect(html).not.toContain('<form')
  })

  it('tanpa cabang sama sekali → pesan izin', async () => {
    getGrants.mockResolvedValue([])
    expect(await render()).toContain('belum diizinkan')
  })

  it('minggu baru terisi dari jadwal rutin; tanpa teks WA; tombol Terbitkan untuk yang berhak', async () => {
    const html = await render({ minggu: '2026-12-14' })
    expect(html).toContain('Minggu, 20 Desember 2026')
    expect(html).toContain('value="Ibadah Raya I"')
    expect(html).toContain('Terbitkan')
    expect(html).not.toContain('Teks WhatsApp')
  })

  it('tanggal bukan Senin diabaikan (memakai minggu berjalan)', async () => {
    const html = await render({ minggu: '2026-12-15' })
    expect(html).not.toContain('Minggu, 21 Desember 2026')
  })

  it('pengkhotbah tanpa week.publish tidak melihat tombol Terbitkan', async () => {
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    const html = await render()
    expect(html).toContain('Simpan draf')
    expect(html).not.toContain('Terbitkan')
  })

  it('minggu lalu menjadi kerangka; pesan penjelasan tampil', async () => {
    getWeekRecord.mockImplementation(async (_b: string, start: string) =>
      start === '2026-12-07'
        ? { startsOn: start, draft: content, published: content, publishedAt: 'x' }
        : null,
    )
    const html = await render({ minggu: '2026-12-14' })
    expect(html).toContain('diambil dari minggu lalu')
    expect(html).toContain('Pdt. Contoh Satu')
    expect(html).not.toContain('Terang yang tidak padam')
  })

  it('sudah terbit → teks WA, tautan Buka WhatsApp, mode tayang; status & galat', async () => {
    getWeekRecord.mockResolvedValue({
      startsOn: '2026-12-14',
      draft: content,
      published: content,
      publishedAt: 'x',
    })
    await expect(render({ minggu: '2026-12-14', ok: 'terbit' })).rejects.toThrow(
      'REDIRECT:/admin/minggu/terbit?minggu=2026-12-14',
    )
    const html = await render({ minggu: '2026-12-14' })
    expect(html).toContain('Teks WhatsApp')
    expect(html).toContain('https://wa.me/?text=')
    expect(html).toContain('Warta lengkap: https://gereja.example/warta/')
    expect(html).toContain('href="/tayang"')
    expect(html).toContain('Terang yang tidak padam')
    expect(await render({ ok: 'draf' })).toContain('Draf tersimpan')
    expect(await render({ galat: 'isian' })).toContain('jam harus HH:MM')
    expect(await render({ galat: 'aneh' })).toContain('Terjadi kesalahan')
  })
})

describe('/admin/minggu (wizard)', () => {
  it('langkah 1 bawaan: nama ibadah dari jadwal rutin, saran nama minggu, tautan mode lengkap', async () => {
    const html = await wizard({ minggu: '2026-12-14' })
    expect(html).toContain('Langkah 1 dari 6')
    expect(html).toContain('aria-current="step"')
    expect(html).toContain('value="Minggu Adven IV"')
    expect(html).toContain('Saran otomatis')
    expect(html).toContain('value="Ibadah Raya I"')
    expect(html).toContain('mode=lengkap')
    expect(html).not.toContain('Kembali</button>')
  })
  it('nama minggu yang sudah diisi tidak digantikan saran', async () => {
    getWeekRecord.mockResolvedValue({
      startsOn: '2026-12-14',
      draft: { ...content, liturgicalName: 'Khusus' },
      published: null,
      publishedAt: null,
    })
    const html = await wizard({ minggu: '2026-12-14', langkah: '1' })
    expect(html).toContain('value="Khusus"')
    expect(html).not.toContain('Saran otomatis')
  })
  it('langkah 2, 3, 4 menampilkan isian yang tepat', async () => {
    getWeekRecord.mockResolvedValue({
      startsOn: '2026-12-14',
      draft: content,
      published: null,
      publishedAt: null,
    })
    const one = await wizard({ minggu: '2026-12-14', langkah: '1' })
    expect(one).toContain('name="s0_theme"')
    expect(one).toContain('name="s1_preacher"')
    const two = await wizard({ minggu: '2026-12-14', langkah: '2' })
    expect(two).toContain('name="s0_song"')
    expect(two).toContain('Hapus lagu 1')
    expect(two).toContain('Tambah lagu')
    expect(two).toContain('Pernah dinyanyikan')
    expect(two).toContain('terakhir Minggu, 13 Desember 2026')
    expect(two).toContain('name="s1_live"')
    expect(two).toContain('Kembali')
    expect(two).toContain('Lanjut ke petugas')
    const four = await wizard({ minggu: '2026-12-14', langkah: '4' })
    expect(four).toContain('name="a4_text"')
    expect(four).toContain('Sukacita')
    const five = await wizard({ minggu: '2026-12-14', langkah: '5' })
    expect(five).toContain('/admin/renungan')
    expect(five).toContain('Lanjut ke pokok doa')
    expect(five).toContain('name="m0_title"')
    expect(five).toContain('name="m2_file"')
    expect(five).not.toContain('name="m3_title"')
    expect(five).not.toContain('Hapus halaman tulisan') // slot kosong: belum ada yang dihapus
    expect(five).not.toContain('Buang foto ini')
    const six = await wizard({ minggu: '2026-12-14', langkah: '6' })
    expect(six).toContain('/admin/doa')
    expect(six).toContain('>Terbitkan<')
  })
  it('langkah 5 memuat halaman manual tersimpan: teks, foto + deskripsi, pilihan buang/hapus', async () => {
    const ID = '11111111-1111-4111-8111-111111111111'
    getWeekRecord.mockImplementation(async (_b: string, d: string) =>
      d === '2026-12-14'
        ? {
            startsOn: d,
            draft: {
              ...content,
              manualPages: [
                {
                  title: 'Sapaan',
                  body: 'Shalom',
                  image: { mediaId: ID, width: 800, height: 600, alt: 'Jemaat' },
                },
                { title: 'Teks', body: 'Saja', image: null },
              ],
            },
            published: null,
            publishedAt: null,
          }
        : null,
    )
    const html = await wizard({ minggu: '2026-12-14', langkah: '5' })
    expect(html).toContain('value="Sapaan"')
    expect(html).toContain('>Shalom</textarea>')
    expect(html).toContain(`name="m0_mediaId" value="${ID}"`)
    expect(html).toContain(`src="/media/${ID}"`)
    expect(html).toContain('Ganti foto')
    expect(html).toContain('Tambah foto')
    expect(html).toContain('Buang foto ini')
    expect(html).toContain('value="Jemaat"')
    expect(html).toContain('name="m1_hapus"')
    expect(html).not.toContain('name="m1_mediaId"')
  })
  it('galat unggah foto punya pesan sendiri', async () => {
    for (const [k, t] of [
      ['foto-format', 'SVG tidak diterima'],
      ['foto-ukuran', 'maksimal 5 MB'],
      ['foto-penyimpanan', 'belum disiapkan'],
    ])
      expect(await wizard({ langkah: '5', galat: k })).toContain(t)
  })
  it('langkah petugas: daftar dengan status & izin tampil; kosong → petunjuk; pratinjau & WA hanya yang berizin', async () => {
    expect(await wizard({ minggu: '2026-12-14', langkah: '3' })).toContain(
      'Belum ada petugas dijadwalkan',
    )
    rosterOverview.mockResolvedValue([
      {
        roleName: 'Singer',
        people: [
          {
            memberId: 'a',
            fullName: 'Budi Santoso',
            status: 'accepted',
            visible: true,
            displayName: 'Budi S.',
          },
          {
            memberId: 'b',
            fullName: 'Ani Wijaya',
            status: 'pending',
            visible: false,
            displayName: 'Ani W.',
          },
        ],
      },
      {
        roleName: 'Kolektan',
        people: [
          {
            memberId: 'c',
            fullName: 'Cici',
            status: 'declined',
            visible: false,
            displayName: 'Cici',
          },
        ],
      },
    ])
    const html = await wizard({ minggu: '2026-12-14', langkah: '3' })
    expect(rosterOverview).toHaveBeenCalledWith('b1', '2026-12-20')
    expect(html).toContain('Budi Santoso · Bersedia · tampil di situs')
    expect(html).toContain('Ani Wijaya · Belum konfirmasi · tidak ditampilkan')
    expect(html).toContain('persetujuan')
    expect(html).toContain('/admin/penatalayanan/rekap')
    getWeekRecord.mockResolvedValue({
      startsOn: '2026-12-14',
      draft: content,
      published: content,
      publishedAt: 'x',
    })
    expect(await wizard({ minggu: '2026-12-14', langkah: '3' })).toContain('outline-accent')
    const preview = await wizard({ minggu: '2026-12-14', langkah: '6' })
    expect(preview).toContain('Petugas Minggu ini')
    expect(preview).toContain('Budi S.')
    expect(preview).not.toContain('Ani W.')
    expect(preview).not.toContain('Cici')
    const full = await render({ minggu: '2026-12-14' })
    expect(full).toContain('• Singer: Budi S.')
    expect(full).not.toContain('Ani W.')
  })
  it('pratinjau: tampilan HP (inert) dengan isi draf dan tombol terbit', async () => {
    getWeekRecord.mockResolvedValue({
      startsOn: '2026-12-14',
      draft: content,
      published: null,
      publishedAt: null,
    })
    const html = await wizard({ minggu: '2026-12-14', langkah: '6' })
    expect(html).toContain('aria-label="Pratinjau HP"')
    expect(html).toContain('inert')
    expect(html).toContain('Terang yang tidak padam')
    expect(html).toContain('Tentang Kami')
    expect(html).toContain('Belum terlihat oleh jemaat')
    expect(html).toContain('>Terbitkan<')
    expect(html).not.toContain('Simpan dan keluar')
    expect(html).not.toContain('outline-accent')
  })
  it('pratinjau: sudah terbit → "Terbitkan perubahan"; tanpa week.publish → catatan', async () => {
    getWeekRecord.mockResolvedValue({
      startsOn: '2026-12-14',
      draft: content,
      published: content,
      publishedAt: 'x',
    })
    expect(await wizard({ minggu: '2026-12-14', langkah: '6' })).toContain('Terbitkan perubahan')
    getGrants.mockResolvedValue([{ role: 'pastor', branchId: 'b1' }])
    expect(await wizard({ minggu: '2026-12-14', langkah: '6' })).toContain(
      'penerbitan oleh Admin Gereja atau Sekretaris',
    )
  })
  it('langkah di luar rentang → langkah 1; galat belum tampil', async () => {
    const html = await wizard({ langkah: '99', galat: 'belum' })
    expect(html).toContain('Langkah 1 dari 6')
    expect(html).toContain('Mulai dari langkah 1')
  })
  it('mode lengkap menampilkan tautan kembali', async () => {
    expect(await render()).toContain('Kembali ke langkah demi langkah')
  })
})
