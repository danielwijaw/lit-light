import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

// Server kedua: LANDING_ONLY=true tanpa database/secret (playwright.config.ts).
test.use({ baseURL: 'http://localhost:3200' })

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

test('beranda = landing page, bukan aplikasi gereja', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Isi sekali tiap minggu')
  await expect(page.getByRole('link', { name: 'Lihat demo' }).first()).toBeVisible()
  await expect(page).toHaveTitle(/Lit Light/)
})

test('rute lain 404: admin, warta, api, cron, dan /landing langsung', async ({ request }) => {
  for (const p of [
    '/admin',
    '/admin/masuk',
    '/warta',
    '/api/cron/harian',
    '/landing',
    '/kalender',
  ]) {
    const res = await request.get(p)
    expect(res.status(), p).toBe(404)
  }
})

test('robots, sitemap, dan kartu OG tersedia', async ({ request }) => {
  expect((await request.get('/robots.txt')).status()).toBe(200)
  expect((await request.get('/sitemap.xml')).status()).toBe(200)
  const og = await request.get('/landing/opengraph-image')
  expect(og.status()).toBe(200)
  expect(og.headers()['content-type']).toContain('image/png')
})

for (const width of [1440, 390]) {
  test.describe(`lebar ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } })

    test('tanpa overflow horizontal dan lolos axe WCAG 2.2 AA', async ({ page }) => {
      await page.goto('/')
      await page.waitForLoadState('networkidle')
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(overflow).toBeLessThanOrEqual(0)
      const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([])
    })
  })
}

test('FAQ terbaca langsung tanpa harus dibuka', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#tanya')).toContainText('Benar-benar gratis?')
  await expect(page.locator('#tanya')).toContainText('lisensi MIT')
})

test('404 mode landing: papan nomor lagu dengan status 404 sungguhan', async ({ page }) => {
  for (const path of ['/admin', '/warta', '/landing', '/tidak-ada.php', '/x.png', '/%61dmin']) {
    const res = await page.goto(path)
    expect(res?.status(), path).toBe(404)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Lagu nomor 404')
    await expect(page.getByRole('link', { name: 'Ke halaman utama' })).toBeVisible()
  }
})
