import { renderToStaticMarkup } from 'react-dom/server'
import { Suspense } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/cache', () => ({ cacheLife: vi.fn(), cacheTag: vi.fn() }))
vi.mock('next/server', () => ({ connection: vi.fn(async () => {}) }))

const base = {
  BETTER_AUTH_SECRET: 'x'.repeat(32),
  NEXT_PUBLIC_APP_URL: 'http://localhost:3000',
  USE_MOCK_DATA: 'true',
}
afterEach(() => {
  vi.unstubAllEnvs()
  vi.doUnmock('@/lib/data/events')
})
function env() {
  vi.resetModules()
  for (const [k, v] of Object.entries(base)) vi.stubEnv(k, v)
}

describe('/kalender', () => {
  it('halaman dibungkus Suspense', async () => {
    env()
    const { default: Page, metadata } = await import('./page')
    expect(Page({ searchParams: Promise.resolve({}) }).type).toBe(Suspense)
    expect(metadata.title).toContain('Kalender')
  })
  it('mode mock: acara demo, tautan .ics, tag cache', async () => {
    env()
    const { KalenderContent } = await import('@/components/KalenderContent')
    const html =
      renderToStaticMarkup(await KalenderContent({})) +
      renderToStaticMarkup(await KalenderContent({ hal: '2' }))
    expect(html).toContain('Doa Tengah Minggu')
    expect(html).toContain('Setiap minggu')
    expect(html).toContain('Bakti sosial akhir tahun')
    expect(html).toContain('href="/kalender/ics"')
    expect(html).toContain('/kalender/ics?id=00000000-0000-4000-8000-0000000000e1')
    expect((await import('next/cache')).cacheTag).toHaveBeenCalledWith('calendar')
  })
  it('tanpa acara → pesan kosong', async () => {
    env()
    vi.doMock('@/lib/data/events', () => ({ listEvents: async () => [] }))
    const { KalenderContent } = await import('@/components/KalenderContent')
    expect(renderToStaticMarkup(await KalenderContent({}))).toContain('Belum ada acara')
  })
})

describe('/kalender/ics', () => {
  const get = async (qs = '') => {
    env()
    const { GET } = await import('./ics/route')
    return GET(new Request(`http://localhost/kalender/ics${qs}`))
  }
  it('semua acara sebagai text/calendar', async () => {
    const r = await get()
    expect(r.status).toBe(200)
    expect(r.headers.get('content-type')).toContain('text/calendar')
    expect(r.headers.get('content-disposition')).toContain('.ics')
    const body = await r.text()
    expect(body).toContain('BEGIN:VCALENDAR')
    expect(body).toContain('SUMMARY:Doa Tengah Minggu')
    expect(body).toContain('SUMMARY:Bakti sosial akhir tahun')
  })
  it('satu acara lewat id; id asing atau bukan uuid → 404', async () => {
    const one = await (await get('?id=00000000-0000-4000-8000-0000000000e1')).text()
    expect(one).toContain('Doa Tengah Minggu')
    expect(one).not.toContain('Bakti sosial')
    expect((await get('?id=00000000-0000-4000-8000-0000000000ff')).status).toBe(404)
    expect((await get('?id=bukan-uuid')).status).toBe(404)
  })
  it('halaman: 7 hari per halaman, navigasi, nomor ngawur dijepit', async () => {
    env()
    const day = (i: number) => ({
      id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      branchId: null,
      title: `Acara ${i}`,
      startsOn: `2099-01-${String(i).padStart(2, '0')}`,
      startTime: '10:00',
      location: '',
      description: '',
      repeat: 'none',
    })
    vi.doMock('@/lib/data/events', () => ({
      listEvents: async () => Array.from({ length: 16 }, (_, i) => day(i + 1)),
    }))
    vi.doMock('@/lib/weeks/content', async (orig) => ({
      ...(await orig<typeof import('@/lib/weeks/content')>()),
      jakartaDate: () => '2099-01-01',
    }))
    const { KalenderContent } = await import('@/components/KalenderContent')
    const one = renderToStaticMarkup(await KalenderContent({}))
    expect(one).toContain('Halaman 1 dari 3')
    expect(one).toContain('Acara 7')
    expect(one).not.toContain('Acara 8')
    expect(one).toContain('href="/kalender?hal=2"')
    const last = renderToStaticMarkup(await KalenderContent({ hal: '99' }))
    expect(last).toContain('Halaman 3 dari 3')
    expect(last).toContain('Acara 16')
    expect(last).toContain('href="/kalender?hal=2"') // sebelumnya
    expect(renderToStaticMarkup(await KalenderContent({ hal: 'abc' }))).toContain('Halaman 1 dari')
  })
})
