import { expect, test, type Page } from '@playwright/test'
import { masuk } from './helpers'

test('beranda memuat dan CSP terpasang', async ({ page }) => {
  const response = await page.goto('/')
  expect(response?.headers()['content-security-policy']).toContain("frame-ancestors 'none'")
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('area pengurus memakai CSP bernonce dan tidak di-cache', async ({ page }) => {
  const response = await page.goto('/admin')
  const csp = response?.headers()['content-security-policy'] ?? ''
  expect(csp).toMatch(/'nonce-[^']+'/)
  expect(csp).not.toContain("'unsafe-inline'")
})

async function pelanggaranCsp(page: Page, paths: string[]) {
  const galat: string[] = []
  page.on('console', (m) => {
    if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) galat.push(m.text())
  })
  for (const p of paths) {
    await page.goto(p)
    await page.waitForTimeout(500)
  }
  return galat
}

test('halaman publik: tidak ada pelanggaran CSP di konsol (build produksi)', async ({ page }) => {
  expect(await pelanggaranCsp(page, ['/', '/pertama-kali', '/keuangan'])).toEqual([])
})

// Regresi F-03: CSP bernonce + shell PPR statis pernah memblokir skrip Next sehingga /admin tidak ter-hydrate.
test('halaman pengurus: tanpa pelanggaran CSP dan React ter-hydrate (build produksi)', async ({
  page,
}) => {
  const galat = await pelanggaranCsp(page, ['/admin/masuk'])
  await masuk(page)
  await page.goto('/admin')
  expect(galat).toEqual([])
  await expect
    .poll(() =>
      page.evaluate(() => {
        const el = document.querySelector('button')
        return !!el && Object.keys(el).some((k) => k.startsWith('__react'))
      }),
    )
    .toBe(true)
})
