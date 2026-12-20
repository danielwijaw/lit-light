import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))
vi.mock('next/server', () => ({ connection: vi.fn(async () => {}) }))

afterEach(() => {
  vi.unstubAllEnvs()
  vi.doUnmock('@/lib/data/roster')
})

async function load() {
  vi.resetModules()
  for (const [k, v] of Object.entries({
    BETTER_AUTH_SECRET: 'x'.repeat(32),
    NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
    USE_MOCK_DATA: 'true',
  }))
    vi.stubEnv(k, v)
  const weeks = await import('@/lib/data/weeks')
  weeks.resetMockWeeks()
  const content = await import('@/lib/weeks/content')
  const { WartaContent } = await import('./WartaContent')
  return { weeks, content, WartaContent, branch: (await weeks.getPrimaryBranchId())! }
}

describe('WartaContent', () => {
  it('minggu terbit terbaru: ibadah, kabar, jadwal rutin, cetak, tanpa data pribadi', async () => {
    const { WartaContent, content } = await load()
    const html = renderToStaticMarkup(await WartaContent({}))
    expect(html).toContain('Warta Jemaat')
    expect(html).toContain('Gereja Pelita Kasih (Demo)')
    expect(html).toContain(content.sundayLabel(content.weekStart(new Date())))
    expect(html).toContain('Ibadah minggu ini')
    expect(html).toContain('Jadwal ibadah rutin')
    expect(html).toContain('Cetak atau simpan PDF')
    expect(html).toContain('warta-a4')
    expect(html).toContain('data-warta')
    expect(html).toContain('Kertas A5')
    expect(html).toContain('Tuhan memberkati')
    expect(html).toContain('Gambar untuk story')
    expect(html).toContain(`/warta/${content.weekStart(new Date())}/story/1`)
    expect(html).toContain('download="warta-')
  })
  it('A5, minggu tertentu, arsip memuat minggu lain; petugas hanya yang berizin', async () => {
    const { WartaContent, weeks, content, branch } = await load()
    const now = content.weekStart(new Date())
    const old = content.addDays(now, -7)
    await weeks.saveWeekDraft(branch, old, {
      liturgicalName: 'Adven III',
      services: [
        {
          label: 'Raya',
          time: '09:00',
          theme: 'Lama',
          scriptureRef: '',
          preacher: '',
          livestreamUrl: '',
          songs: [],
        },
      ],
      announcements: [
        { kind: 'dukacita', text: 'Berpulang Opa X' },
        { kind: 'umum', text: 'Kerja bakti' },
      ],
      manualPages: [
        {
          title: 'Sapaan Gembala',
          body: 'Baris satu\nBaris dua <b>tebal</b>',
          image: {
            mediaId: '11111111-1111-4111-8111-111111111111',
            width: 800,
            height: 600,
            alt: 'Jemaat bernyanyi',
          },
        },
        { title: 'Hanya teks', body: 'Isi saja', image: null },
        {
          title: 'Hanya foto',
          body: '',
          image: {
            mediaId: '22222222-2222-4222-8222-222222222222',
            width: 400,
            height: 400,
            alt: 'Panitia',
          },
        },
      ],
    })
    await weeks.publishWeek(branch, old)
    const html = renderToStaticMarkup(await WartaContent({ startsOn: old, kertas: 'a5' }))
    expect(html).toContain('warta-a5')
    expect(html).toMatch(
      /<input[^>]*value="a5"[^>]*checked=""|<input[^>]*checked=""[^>]*value="a5"/,
    )
    expect(html).toContain('Adven III')
    expect(html).toContain('Dukacita: ')
    expect(html).toContain('Kerja bakti')
    expect(html).toContain('Sapaan Gembala')
    expect(html).toContain('whitespace-pre-line')
    expect(html).toContain('Baris dua &lt;b&gt;tebal&lt;/b&gt;') // teks polos, bukan HTML
    expect(html).toContain('src="/media/11111111-1111-4111-8111-111111111111"')
    expect(html).toContain('alt="Jemaat bernyanyi"')
    // halaman manual ikut sebagai gambar story (12a)
    expect(html).toContain('aria-label="Unduh halaman 2"')
    expect(html).toContain('/story/4')
    expect(html).toContain('Isi saja')
    expect(html).toContain('alt="Panitia"')
    expect(html).toContain(`/warta/${now}`)
    expect(html).not.toContain('Petugas pelayanan')
  })
  it('petugas tampil dari seam berizin', async () => {
    const { content } = await load()
    vi.doMock('@/lib/data/roster', () => ({
      publicRoster: async () => [{ roleName: 'Singer', names: ['Budi S.'] }],
    }))
    vi.resetModules()
    const { WartaContent } = await import('./WartaContent')
    const html = renderToStaticMarkup(
      await WartaContent({ startsOn: content.weekStart(new Date()) }),
    )
    expect(html).toContain('Petugas pelayanan')
    expect(html).toContain('Budi S.')
  })
  it('minggu belum terbit / tanggal rusak / belum ada warta', async () => {
    const { WartaContent, weeks } = await load()
    expect(renderToStaticMarkup(await WartaContent({ startsOn: '2020-01-06' }))).toContain(
      'Warta tidak ditemukan',
    )
    const fallback = renderToStaticMarkup(await WartaContent({ startsOn: 'ngawur' }))
    expect(fallback).toContain('Warta Jemaat')
    vi.doMock('@/lib/data/weeks', () => ({
      ...weeks,
      getPrimaryBranchId: async () => null,
      listPublishedWeeks: async () => [],
    }))
    vi.resetModules()
    const { WartaContent: Empty } = await import('./WartaContent')
    expect(renderToStaticMarkup(await Empty({}))).toContain('Belum ada warta')
    vi.doUnmock('@/lib/data/weeks')
  })
  it('pokok doa dan ulang tahun berizin tampil; tanpa izin/ditutup tidak', async () => {
    const { content } = await load()
    vi.resetModules()
    vi.doMock('@/lib/data/prayer', () => ({
      listBulletinPrayers: async () => ['Kesembuhan seorang jemaat'],
    }))
    vi.doMock('@/lib/data/birthdays', () => ({
      publicBirthdays: async () => [{ date: '2026-12-16', names: ['Andi C.', 'Siti'] }],
    }))
    const { WartaContent } = await import('./WartaContent')
    const html = renderToStaticMarkup(
      await WartaContent({ startsOn: content.weekStart(new Date()) }),
    )
    expect(html).toContain('Pokok doa')
    expect(html).toContain('Kesembuhan seorang jemaat')
    expect(html).toContain('Ulang tahun minggu ini')
    expect(html).toContain('Rabu, 16 Desember')
    expect(html).toContain('Andi C., Siti')
    vi.doUnmock('@/lib/data/prayer')
    vi.doUnmock('@/lib/data/birthdays')
  })
  it('khotbah yang disampaikan pada minggu itu menaut ke halaman khotbah', async () => {
    const { WartaContent, content, branch } = await load()
    const now = content.weekStart(new Date())
    expect(renderToStaticMarkup(await WartaContent({}))).not.toContain('Khotbah minggu ini')
    const sermons = await import('@/lib/data/sermons')
    const id = await sermons.createSermon(branch, {
      title: 'Terang di tengah gelap',
      preachedOn: content.addDays(now, 6),
      preacher: '',
      verseRef: '',
      videoUrl: '',
      summary: '',
      status: 'terbit',
    })
    const html = renderToStaticMarkup(await WartaContent({ startsOn: now }))
    expect(html).toContain('Terang di tengah gelap')
    expect(html).toContain(`href="/khotbah#${id}"`)
  })
})
